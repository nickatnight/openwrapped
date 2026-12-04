import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import sharp from 'sharp'

const root = join(import.meta.dirname, '..')
const chrome =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const at = (path) => `file://${join(root, path)}`
const card = (path, left, top, turn) =>
  `<img class="card" src="${at(`public/samples/${path}.webp`)}" style="left:${left}px;top:${top}px;transform:rotate(${turn}deg)">`

// The words stay inside the central 630x630 square, so square link previews keep them whole.
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Fredoka;src:url(${at('node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2')});font-weight:300 700}
@font-face{font-family:'DM Sans';src:url(${at('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2')});font-weight:100 1000}
*{margin:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden;background:#1b1030;color:#fff4f6}
.card{position:absolute;width:236px;height:420px;border-radius:22px;object-fit:cover}
.stack{position:absolute;left:285px;width:630px;height:630px;display:flex;flex-direction:column;justify-content:center;padding:0 30px}
h1{font:700 100px/0.95 Fredoka;letter-spacing:-0.035em}
h1 span{display:flex;align-items:center;gap:20px;margin-top:10px}
.slot{width:160px;height:90px;border-radius:16px;object-fit:cover}
p{font:500 30px/1.35 'DM Sans';margin-top:36px;text-wrap:balance}
</style>
${card('uber/rides-taken', -45, -40, -8)}
${card('doordash/spent-on-food', 30, 270, 5)}
${card('gitlab/commits-pushed', 955, -60, 7)}
${card('hacker-news/busiest-month', 1000, 260, -6)}
<div class="stack">
<h1>Your year,<span><img class="slot" src="${at('public/samples/hero.webp')}">wrapped.</span></h1>
<p>From your own Netflix, Uber, DoorDash, Eventbrite, GitHub, GitLab or Hacker&nbsp;News data.</p>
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
