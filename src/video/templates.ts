import type { Ctx } from './render'

export type Template = {
  name: string
  font: string
  fg: string
  muted: string
  /** Must depend only on t so every export of the same video is identical. */
  background: (ctx: Ctx, t: number, w: number, h: number) => void
}

export const templates: [Template, ...Template[]] = [
  {
    name: 'Neon',
    font: 'system-ui, sans-serif',
    fg: '#ffffff',
    muted: 'rgba(255,255,255,0.75)',
    background(ctx, t, w, h) {
      const a = t * 0.3
      const g = ctx.createLinearGradient(
        w / 2 - Math.cos(a) * w,
        h / 2 - Math.sin(a) * h,
        w / 2 + Math.cos(a) * w,
        h / 2 + Math.sin(a) * h,
      )
      g.addColorStop(0, '#2b0b6e')
      g.addColorStop(0.5, '#6d28d9')
      g.addColorStop(1, '#db2777')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    },
  },
  {
    name: 'Mono',
    font: 'ui-monospace, Menlo, monospace',
    fg: '#ffffff',
    muted: '#facc15',
    background(ctx, t, w, h) {
      ctx.fillStyle = '#0a0a0a'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#facc15'
      ctx.beginPath()
      ctx.arc(w * (0.9 + 0.03 * Math.sin(t * 0.8)), h * 0.08, Math.min(w, h) * 0.25, 0, Math.PI * 2)
      ctx.fill()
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
