// Remakes the sample pictures in public/samples/<service>/ from the sample wraps (src/vendors/samples.ts),
// with the site's own renderer and encoder, in headless Chrome. Rerun after any change to the cards.
//
//   pnpm dev --port 5450        (in another terminal)
//   node scripts/samples.mjs    (Node 22+, an installed Chrome; CHROME_PATH overrides the path)
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const origin = process.env.ORIGIN ?? 'http://127.0.0.1:5450'
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

// The cards the pages show, by sample name. Services with a guide also get their end frame and a 16:9 clip.
const guided = ['Netflix', 'Uber', 'DoorDash', 'Hacker News']
const wanted = {
  Netflix: ['Hours watched', 'Top shows', 'Late-night sessions', 'Favorite device'],
  Uber: ['Rides taken', 'Miles traveled', 'Top cities', 'Late-night rides'],
  DoorDash: ['Orders placed', 'Spent on food', 'Top restaurants', 'Most ordered'],
  'Hacker News': ['Stories', 'Points on your top story', 'Busiest month', 'Late-night posts'],
  GitHub: ['Commits'],
  GitLab: ['Commits pushed'],
}

// The home hero's loop: this sample at card size, from its intro to its second card.
const hero = 'Netflix'

// Runs in the page. Imports the app's own modules from the dev server and returns base64 files.
async function render({ wanted, guided, hero }) {
  const at = (path) => import(/* @vite-ignore */ path)
  const { sampleSlides } = await at('/src/vendors/samples.ts')
  const { buildScenes, cardTimes } = await at('/src/video/timeline.ts')
  const { createRenderer } = await at('/src/video/render.ts')
  const { glyphsDrawn, loadFonts } = await at('/src/video/fonts.ts')
  // The browser can't resolve a bare 'mediabunny'; take the path the dev server gave the encoder.
  const encoder = await (await fetch('/src/video/encode.ts')).text()
  const mb = await at(encoder.match(/from\s*["']([^"']*mediabunny[^"']*)["']/)[1])
  const year = 2026
  const slug = (s) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  const base64 = async (blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000)
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(s)
  }
  const webp = async (canvas) =>
    base64(await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.9)))
  // A 1080x1920 frame, drawn down to 432x768 (2x the largest CSS width a card shows at) as the studio would save it.
  const card = async (draw, t) => {
    const full = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 })
    draw(full.getContext('2d'), t)
    const small = Object.assign(document.createElement('canvas'), { width: 432, height: 768 })
    const ctx = small.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(full, 0, 0, 432, 768)
    return webp(small)
  }

  // Frames from..to of `draw`, as H.264 at `bitrate` and 30 fps, plus a WebP poster drawn at `still`.
  const clip = async (draw, w, h, from, to, still, bitrate) => {
    const canvas = new OffscreenCanvas(w, h)
    const ctx = canvas.getContext('2d')
    draw(ctx, still)
    const poster = Object.assign(document.createElement('canvas'), { width: w, height: h })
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
    const tall = createRenderer(scenes, { w: 1080, h: 1920 })
    for (const title of titles) {
      const found = times.find(({ scene }) => scene.title === title)
      if (!found) throw new Error(`${name} has no ${title} card`)
      files[`${dir}/${slug(title)}.webp`] = await card(tall, found.t)
    }
    if (!guided.includes(name)) continue
    files[`${dir}/end.webp`] = await card(tall, times.at(-1).t)

    // The clip: the first card settled, then the next one arriving, at 16:9 and 480x270 (2x the slot it plays in).
    const wide = createRenderer(scenes, { w: 480, h: 270 })
    const from = times[1].t - 1
    const small = await clip(wide, 480, 270, from, times[2].t, from, 140_000)
    files[`${dir}/clip.webp`] = small.poster
    files[`${dir}/clip.mp4`] = small.video
    if (name !== hero) continue
    // The hero loop: intro to second card at the shipped card size, about 260 kB, its poster the first card.
    const start = times[0].t - 1
    const end = times[2].t
    const cardSized = createRenderer(scenes, { w: 432, h: 768 })
    const big = await clip(
      cardSized,
      432,
      768,
      start,
      end,
      times[1].t,
      Math.round((260_000 * 8) / (end - start)),
    )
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
  await new Promise((resolve) => setTimeout(resolve, 3000))
  const { result, exceptionDetails } = await send(
    'Runtime.evaluate',
    {
      expression: `(${render})(${JSON.stringify({ wanted, guided, hero })})`,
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
  const exited = new Promise((resolve) => browser.once('exit', resolve))
  browser.kill()
  await exited
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
