import type { ByKind, RankingSlide, Slide } from '../domain'
import { formatStat, rankingLines, topLabel } from '../format'
import type { Format } from './formats'
import type { Template } from './templates'
import { sceneAt, type Scene, type Scenes } from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

/** cy is the headline's centre line; the title sits 15% of the height above it. */
type Frame = { tpl: Template; w: number; h: number; unit: number; maxW: number; sceneTime: number; fadeOut: number; cy: number }

type SceneRenderers = { [K in Slide['kind']]: (ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) => void }

const sceneRenderers: SceneRenderers = {
  stat: (ctx, s, frame) => drawHeadline(ctx, frame, formatStat(s), s.detail ? [s.detail] : [], (p) => formatStat(s, p)),
  ranking: (ctx, s, frame) => drawBars(ctx, frame, s, drawHeadline(ctx, frame, topLabel(s), [])),
}

const renderScene = <K extends Slide['kind']>(kind: K, ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) =>
  sceneRenderers[kind](ctx, scene, frame)

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
/** Eases out past 1 and settles back, for a pop with a slight overshoot. */
const easeOutBack = (x: number) => 1 + 2.7 * (clamp(x) - 1) ** 3 + 1.7 * (clamp(x) - 1) ** 2

function wrapText(ctx: Ctx, text: string, maxW: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= maxW) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

export function createRenderer(scenes: Scenes, tpl: Template, { w, h }: Format, { vendor, year }: { vendor: string; year: number }): Render {
  const unit = Math.min(w, h) / 1080
  const maxW = w * 0.84
  return (ctx, t) => {
    tpl.background(ctx, t, w, h)
    drawProgressBars(ctx, scenes, t, tpl.fg, w, unit)

    const s = sceneAt(scenes, t)
    const sceneTime = t - s.start
    const fadeOut = clamp((s.duration - sceneTime) / 0.3)
    // In square and wide frames a ranking moves up to leave room for its bars.
    const cy = h * (s.kind === 'ranking' && h <= w ? 0.36 : 0.45)
    const frame = { tpl, w, h, unit, maxW, sceneTime, fadeOut, cy }
    drawAccent(ctx, frame)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const slide = ease(sceneTime / 0.5)
    ctx.globalAlpha = slide * fadeOut
    ctx.fillStyle = tpl.muted
    ctx.font = `600 ${52 * unit}px ${tpl.font}`
    ctx.fillText(s.title, w / 2 - (1 - slide) * 160 * unit, cy - h * 0.15, maxW)

    renderScene(s.kind, ctx, s, frame)

    // The closing scene already says OpenWrapped, so the footer leaves with the scene before it.
    if (s !== scenes.at(-1)) {
      ctx.globalAlpha = s === scenes.at(-2) ? fadeOut : 1
      ctx.fillStyle = tpl.muted
      ctx.font = `600 ${30 * unit}px ${tpl.font}`
      ctx.fillText(`OpenWrapped · ${vendor} ${year}`, w / 2, h - 100 * unit, maxW)
    }
    ctx.globalAlpha = 1
  }
}

function drawProgressBars(ctx: Ctx, scenes: Scenes, t: number, color: string, w: number, unit: number) {
  const gap = 8 * unit
  const barW = (w - 80 * unit - gap * (scenes.length - 1)) / scenes.length
  ctx.fillStyle = color
  scenes.forEach((sc, i) => {
    const x = 40 * unit + i * (barW + gap)
    ctx.globalAlpha = 0.3
    ctx.fillRect(x, 40 * unit, barW, 6 * unit)
    ctx.globalAlpha = 1
    ctx.fillRect(x, 40 * unit, barW * clamp((t - sc.start) / sc.duration), 6 * unit)
  })
}

function fitHeadline(ctx: Ctx, text: string, font: string, maxW: number, maxH: number, unit: number) {
  for (let size = 200 * unit; ; size *= 0.9) {
    ctx.font = `800 ${size}px ${font}`
    const lines = wrapText(ctx, text, maxW)
    const fits = lines.length <= 2 && lines.length * size * 1.1 <= maxH && lines.every((l) => ctx.measureText(l).width <= maxW)
    if (fits || size < 70 * unit) return { size, lines }
  }
}

/** A ring with a burst of rays that expands once from behind the value and fades within the scene's first second. */
function drawAccent(ctx: Ctx, { tpl, w, unit, sceneTime, fadeOut, cy }: Frame) {
  const e = (sceneTime - 0.25) / 0.9
  if (e <= 0 || e >= 1) return
  const r = (120 + ease(e) * 420) * unit
  const cx = w / 2
  ctx.strokeStyle = tpl.muted
  ctx.globalAlpha = (1 - e) * 0.7 * fadeOut
  ctx.lineWidth = (4 + 14 * (1 - e)) * unit
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    ctx.moveTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15)
    ctx.lineTo(cx + Math.cos(a) * r * 1.35, cy + Math.sin(a) * r * 1.35)
  }
  ctx.stroke()
}

/** Returns the y of the first line under the headline. */
function drawHeadline(ctx: Ctx, frame: Frame, finalValue: string, detail: string[], countUp?: (p: number) => string) {
  const { tpl, w, h, unit, maxW, sceneTime, fadeOut, cy } = frame
  // Fit the final value, not the counting one, so the size doesn't change while counting.
  // Keep it 40 units clear of the title above, and as far below the centre line.
  const { size, lines: fitted } = fitHeadline(ctx, finalValue, tpl.font, maxW, h * 0.3 - 80 * unit, unit)
  const fitsOneLine = fitted.length === 1
  const lines = countUp && fitsOneLine ? [countUp(ease((sceneTime - 0.3) / 1.2))] : fitted
  const top = cy - (lines.length - 1) * size * 0.55

  // Pop in around the headline's centre: grow from 60% with a slight overshoot.
  const pop = clamp((sceneTime - 0.3) / 0.5)
  const k = 0.6 + 0.4 * easeOutBack(pop)
  ctx.fillStyle = tpl.fg
  ctx.save()
  ctx.translate(w / 2, cy)
  ctx.scale(k, k)
  ctx.font = `800 ${size}px ${tpl.font}`
  ctx.globalAlpha = ease(pop / 0.5) * fadeOut
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.1, maxW))
  ctx.restore()

  ctx.font = `500 ${40 * unit}px ${tpl.font}`
  const y = top + (lines.length - 0.5) * size * 1.1 + 50 * unit
  detail.forEach((line, i) => {
    ctx.globalAlpha = ease((sceneTime - 0.9 - i * 0.15) / 0.4) * fadeOut * 0.9
    ctx.fillText(line, w / 2, y + i * 58 * unit, maxW)
  })
  return y
}

/** One bar per item below the headline, widths proportional to the counts, growing in one after another. */
function drawBars(ctx: Ctx, { tpl, w, h, unit, maxW, sceneTime, fadeOut }: Frame, s: RankingSlide, y: number) {
  const max = Math.max(...s.items.map((item) => item.count))
  const barsW = Math.min(maxW, 900 * unit)
  // Fill the space down to the footer, but no taller than 110 units a bar.
  const pitch = Math.min(110 * unit, (h - 150 * unit - y) / s.items.length)
  const barH = pitch * 0.78
  const x = w / 2 - barsW / 2
  ctx.textAlign = 'left'
  ctx.font = `600 ${Math.min(40 * unit, barH * 0.5)}px ${tpl.font}`
  rankingLines(s).forEach((line, i) => {
    const grow = ease((sceneTime - 0.7 - i * 0.12) / 0.7)
    const top = y - 20 * unit + i * pitch
    ctx.globalAlpha = clamp(grow * 3) * fadeOut
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.beginPath()
    ctx.roundRect(x, top, barsW, barH, barH / 2)
    ctx.fill()
    ctx.globalAlpha *= 0.35
    ctx.fillStyle = tpl.muted
    ctx.beginPath()
    ctx.roundRect(x, top, (barsW * (s.items[i]?.count ?? 0) * grow) / max, barH, barH / 2)
    ctx.fill()
    ctx.globalAlpha = clamp(grow * 3) * fadeOut
    ctx.fillStyle = tpl.fg
    ctx.fillText(line, x + 28 * unit, top + barH / 2, barsW - 56 * unit)
  })
  ctx.textAlign = 'center'
}
