import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const origin = process.env.ORIGIN ?? 'http://127.0.0.1:5450'
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const guided = ['Netflix', 'Uber', 'DoorDash', 'Eventbrite', 'Hacker News']
const wanted = {
  Netflix: ['Hours watched', 'Top shows', 'Late-night sessions', 'Favorite device'],
  Uber: ['Rides taken', 'Miles traveled', 'Top cities', 'Late-night rides'],
  DoorDash: ['Orders placed', 'Spent on food', 'Top restaurants', 'Most ordered'],
  Eventbrite: ['Events', 'Spent on tickets', 'Top venues', 'Busiest month'],
  'Hacker News': ['Stories', 'Points on your top story', 'Busiest month', 'Late-night posts'],
  GitHub: ['Commits'],
  GitLab: ['Commits pushed'],
}

const hero = 'Netflix'

async function renderInPage({ wanted, guided, hero }) {
  const at = (path) => import(path)
  const { sampleSlides, slug } = await at('/src/lib/vendors/samples.ts')
  const { buildScenes, cardTimes } = await at('/src/lib/video/timeline.ts')
  const { createRenderer } = await at('/src/lib/video/render.ts')
  const { glyphsDrawn, loadFonts } = await at('/src/lib/video/fonts.ts')
  // The browser can't resolve a bare 'mediabunny'; take the path the dev server gave the encoder.
  const encoder = await (await fetch('/src/lib/video/encode.ts')).text()
  const mb = await at(encoder.match(/from\s*["']([^"']*mediabunny[^"']*)["']/)[1])
  const year = 2026
  const story = { width: 1080, height: 1920 }
  // Twice the widest the site shows a card, in CSS pixels.
  const cardFile = { width: 432, height: 768 }
  const guideClip = { width: 480, height: 270 }
  const guideClipBytes = 99_000
  const heroBitrate = 140_000
  const base64 = async (blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(s)
  }
  const webp = async (canvas) =>
    base64(await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.9)))
  const card = async (draw, t) => {
    const full = Object.assign(document.createElement('canvas'), story)
    draw(full.getContext('2d'), t)
    const small = Object.assign(document.createElement('canvas'), cardFile)
    const ctx = small.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(full, 0, 0, cardFile.width, cardFile.height)
    return webp(small)
  }

  // The home headline's 16:9 slot shows this band of a card, 40% of the way down: draw only that, at clip size.
  const band = (draw) => {
    const full = new OffscreenCanvas(story.width, story.height)
    const h = (story.width * 9) / 16
    const top = (story.height - h) * 0.4
    return (ctx, t) => {
      draw(full.getContext('2d'), t)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(full, 0, top, story.width, h, 0, 0, ctx.canvas.width, ctx.canvas.height)
    }
  }

  const clip = async ({ draw, width, height, from, to, posterAt, bitrate }) => {
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    draw(ctx, posterAt)
    const poster = Object.assign(document.createElement('canvas'), { width, height })
    poster.getContext('2d').drawImage(canvas, 0, 0)
    const output = new mb.Output({
      format: new mb.Mp4OutputFormat(),
      target: new mb.BufferTarget(),
    })
    const fps = 30
    const video = new mb.CanvasSource(canvas, { codec: 'avc', bitrate })
    output.addVideoTrack(video, { frameRate: fps })
    await output.start()
    for (let i = 0; i < Math.round((to - from) * fps); i++) {
      draw(ctx, from + i / fps)
      await video.add(i / fps, 1 / fps)
    }
    await output.finalize()
    return { poster: await webp(poster), video: await base64(new Blob([output.target.buffer])) }
  }

  const files = {}
  for (const [name, titles] of Object.entries(wanted)) {
    const scenes = buildScenes(name, year, sampleSlides(name))
    await loadFonts(glyphsDrawn(scenes))
    for (const face of [
      '700 16px "Fredoka Variable"',
      '500 16px "DM Sans Variable"',
      '500 16px "DM Mono"',
    ])
      if (!document.fonts.check(face)) throw new Error(`font not loaded: ${face}`)
    const dir = slug(name)
    const times = cardTimes(scenes)
    const tall = createRenderer(scenes, { w: story.width, h: story.height })
    for (const title of titles) {
      const found = times.find(({ scene }) => scene.title === title)
      if (!found) throw new Error(`${name} has no ${title} card`)
      files[`${dir}/${slug(title)}.webp`] = await card(tall, found.t)
    }
    if (!guided.includes(name)) continue
    files[`${dir}/end.webp`] = await card(tall, times.at(-1).t)

    const from = times[1].t - 1
    const to = times[2].t
    const small = await clip({
      ...guideClip,
      draw: createRenderer(scenes, { w: guideClip.width, h: guideClip.height }),
      from,
      to,
      posterAt: from,
      bitrate: Math.round((guideClipBytes * 8) / (to - from)),
    })
    files[`${dir}/clip.webp`] = small.poster
    files[`${dir}/clip.mp4`] = small.video
    if (name !== hero) continue
    // End on the first card's number and hold it: the next card's label and question can't share the band whole.
    const held = times[1].t
    const big = await clip({
      ...guideClip,
      draw: band((ctx, t) => tall(ctx, Math.min(t, held))),
      from: times[0].t - 1,
      to: held + 1.5,
      posterAt: held,
      bitrate: heroBitrate,
    })
    files['hero.webp'] = big.poster
    files['hero.mp4'] = big.video
  }
  return files
}

const profile = mkdtempSync(join(tmpdir(), 'samples-chrome-'))
const browser = spawn(
  chrome,
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
try {
  const endpoint = await new Promise((resolve, reject) => {
    let log = ''
    browser.stderr.on('data', (d) => {
      log += d
      const m = log.match(/DevTools listening on (ws:\/\/\S+)/)
      if (m) resolve(m[1])
    })
    browser.on('exit', () => reject(new Error(`Chrome exited:\n${log}`)))
  })
  const socket = new WebSocket(endpoint)
  await new Promise((resolve) => socket.addEventListener('open', resolve))
  let id = 0
  const waiting = new Map()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    waiting.get(message.id)?.(message)
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      id += 1
      waiting.set(id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)))
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  const { targetId } = await send('Target.createTarget', { url: `${origin}/` })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const loaded = `location.origin === ${JSON.stringify(origin)} && document.readyState === 'complete'`
  for (let tries = 0; ; tries++) {
    const { result } = await send('Runtime.evaluate', { expression: loaded }, sessionId)
    if (result.value) break
    if (tries === 300) throw new Error(`${origin}/ did not load; is the dev server running?`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  const { result, exceptionDetails } = await send(
    'Runtime.evaluate',
    {
      expression: `(${renderInPage})(${JSON.stringify({ wanted, guided, hero })})`,
      awaitPromise: true,
      returnByValue: true,
    },
    sessionId,
  )
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description)
  for (const [path, data] of Object.entries(result.value)) {
    const file = join('public', 'samples', path)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log(`${file}  ${(Buffer.byteLength(data, 'base64') / 1000).toFixed(1)} kB`)
  }
  socket.close()
} finally {
  if (browser.exitCode === null && browser.signalCode === null) {
    const exited = new Promise((resolve) => browser.once('exit', resolve))
    browser.kill()
    await exited
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
