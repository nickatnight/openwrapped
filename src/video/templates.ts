import type { Ctx } from './render'

export type Template = {
  name: string
  font: string
  fg: string
  muted: string
  /** Must depend only on t so every export of the same video is identical. */
  background: (ctx: Ctx, t: number, w: number, h: number) => void
}

/** Seeded pseudo-random in [0, 1): the same i always gives the same value, so layouts stay deterministic. */
const rand = (i: number) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1

/** A soft round glow of colour `rgb` ("r,g,b") fading to transparent at radius r. */
function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${alpha})`)
  g.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

const neonOrbs = ['244,114,182', '34,211,238', '167,139,250', '251,113,133', '96,165,250']

export const templates: [Template, ...Template[]] = [
  {
    name: 'Neon',
    font: 'system-ui, sans-serif',
    fg: '#ffffff',
    muted: 'rgba(255,255,255,0.75)',
    background(ctx, t, w, h) {
      const a = t * 0.3
      const g = ctx.createLinearGradient(w / 2 - Math.cos(a) * w, h / 2 - Math.sin(a) * h, w / 2 + Math.cos(a) * w, h / 2 + Math.sin(a) * h)
      g.addColorStop(0, '#2b0b6e')
      g.addColorStop(0.5, '#6d28d9')
      g.addColorStop(1, '#db2777')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)

      // Orbs drift on slow Lissajous loops that sweep the whole frame, top and bottom included.
      const r = Math.max(w, h) * 0.24
      neonOrbs.forEach((rgb, i) => {
        const x = w * (0.5 + 0.5 * Math.sin(t * (0.21 + rand(i) * 0.12) + i * 2.1))
        const y = h * (0.5 + 0.5 * Math.cos(t * (0.17 + rand(i + 9) * 0.1) + i * 1.3))
        glow(ctx, x, y, r * (0.8 + 0.4 * rand(i + 5)), rgb, 0.8)
      })

      // Sparkles twinkle and rise slowly, wrapping from the top back to the bottom.
      ctx.fillStyle = '#ffffff'
      const s = Math.min(w, h) / 1080
      for (let i = 0; i < 40; i++) {
        const x = rand(i + 100) * w
        const y = (((rand(i + 200) * h - t * (12 + rand(i + 300) * 24) * s) % h) + h) % h
        ctx.globalAlpha = 0.25 + 0.55 * Math.max(0, Math.sin(t * (1.5 + rand(i + 500) * 2) + i))
        ctx.beginPath()
        ctx.arc(x, y, (2 + rand(i + 400) * 3) * s, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    },
  },
  {
    name: 'Mono',
    font: 'ui-monospace, Menlo, monospace',
    fg: '#ffffff',
    muted: '#facc15',
    background(ctx, t, w, h) {
      const s = Math.min(w, h) / 1080
      const sx = w * (0.9 + 0.03 * Math.sin(t * 0.8))
      const sy = h * 0.08
      const sr = Math.min(w, h) * 0.25
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, w, h)

      // A dot grid ripples outward from the sun.
      ctx.fillStyle = '#ffffff'
      const gap = 90 * s
      for (let x = gap / 2; x < w; x += gap) {
        for (let y = gap / 2; y < h; y += gap) {
          const wave = Math.max(0, Math.sin(Math.hypot(x - sx, y - sy) / (160 * s) - t * 3))
          const size = (4 + 8 * wave) * s
          ctx.globalAlpha = 0.12 + 0.28 * wave
          ctx.fillRect(x - size / 2, y - size / 2, size, size)
        }
      }

      // The sun pulses and sends out a ring every two seconds.
      ctx.globalAlpha = 1
      ctx.fillStyle = ctx.strokeStyle = '#facc15'
      ctx.beginPath()
      ctx.arc(sx, sy, sr * (1 + 0.05 * Math.sin(t * 2.4)), 0, Math.PI * 2)
      ctx.fill()
      const ring = (t / 2) % 1
      ctx.globalAlpha = 1 - ring
      ctx.lineWidth = 10 * s
      ctx.beginPath()
      ctx.arc(sx, sy, sr * (1.1 + ring * 0.9), 0, Math.PI * 2)
      ctx.stroke()

      // A ticker band scrolls along the bottom edge.
      const band = 64 * s
      ctx.globalAlpha = 1
      ctx.fillRect(0, h - band, w, band)
      ctx.fillStyle = '#0a0a0a'
      ctx.font = `700 ${34 * s}px ui-monospace, Menlo, monospace`
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const tile = 'WRAPPED ★ '
      const tileW = ctx.measureText(tile).width
      for (let x = -((t * 120 * s) % tileW); x < w; x += tileW) ctx.fillText(tile, x, h - band / 2)
    },
  },
  {
    name: 'Sunset',
    font: 'Georgia, serif',
    fg: '#ffffff',
    muted: 'rgba(255,255,255,0.8)',
    background(ctx, t, w, h) {
      const cy = h * (1.1 - 0.04 * Math.sin(t * 0.5))
      const g = ctx.createRadialGradient(w / 2, cy, 0, w / 2, cy, Math.max(w, h))
      g.addColorStop(0, '#fbbf24')
      g.addColorStop(0.3, '#f97316')
      g.addColorStop(0.6, '#be123c')
      g.addColorStop(1, '#1e1b4b')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    },
  },
]
