import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import sharp from 'sharp'

import { year } from '../src/lib/year.ts'

const root = join(import.meta.dirname, '..')
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const at = (path) => `file://${join(root, path)}`
const card = (path, left, top, turn) =>
  `<img class="card" src="${at(`public/samples/${path}.webp`)}" style="left:${left}px;top:${top}px;transform:rotate(${turn}deg)">`

// The first screen of the home page: the headline, and the Netflix sample in a phone with cards fanned behind it.
// The words stay inside the central 630x630 square, so square link previews keep them whole.
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Fredoka;src:url(${at('node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2')});font-weight:300 700}
@font-face{font-family:'DM Sans';src:url(${at('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')});font-weight:100 1000}
*{margin:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden;background:#fff4f6;color:#1b1030}
.card{position:absolute;width:196px;height:348px;border:8px solid #1b1030;border-radius:26px;object-fit:cover;background:#1b1030}
.phone{position:absolute;left:870px;top:52px;width:296px;height:526px;border:9px solid #1b1030;border-radius:36px;object-fit:cover;background:#1b1030}
.stack{position:absolute;left:285px;width:600px;height:630px;display:flex;flex-direction:column;justify-content:center;padding:0 10px}
h1{font:700 118px/0.92 Fredoka;letter-spacing:-0.04em}
p{font:500 29px/1.35 'DM Sans';margin-top:34px;text-wrap:balance}
</style>
${card('uber/miles-traveled', -70, -30, -9)}
${card('doordash/end', 40, 300, 6)}
${card('gitlab/commits-pushed', 1050, 110, 10)}
<img class="phone" src="${at('public/samples/netflix/hours-watched.webp')}">
<div class="stack">
<h1>Your ${year},<br>wrapped.</h1>
<p>A short video and cards from your Netflix, Uber, DoorDash, Eventbrite, GitHub, GitLab or Hacker&nbsp;News data.</p>
</div>`

const dir = mkdtempSync(join(tmpdir(), 'og-'))
try {
  writeFileSync(join(dir, 'og.html'), html)
  const shot = join(dir, 'og.png')
  const run = spawnSync(chrome, [
    '--headless=new',
    `--user-data-dir=${join(dir, 'profile')}`,
    '--allow-file-access-from-files',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    '--virtual-time-budget=3000',
    `--screenshot=${shot}`,
    `file://${join(dir, 'og.html')}`,
  ])
  if (run.status !== 0) throw new Error(`Chrome exited ${run.status}: ${run.stderr}`)
  // A full-colour PNG is about 184 kB; 256 colours look the same and keep it under the 150 kB tests/meta.test.ts allows.
  const { size } = await sharp(shot)
    .png({ palette: true, colors: 256, effort: 10, compressionLevel: 9, dither: 0.6 })
    .toFile(join(root, 'public/og.png'))
  console.log(`public/og.png: ${size} bytes`)
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
