import type { ByKind, RankingSlide, Slide } from '../domain'
import { formatStat, rankingLines, topLabel } from '../format'
import type { Format } from './formats'
import type { Template } from './templates'
import { type Scene, sceneAt, type Scenes } from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

type Frame = {
  tpl: Template
  w: number
  unit: number
  maxW: number
  sceneTime: number
  fadeOut: number
  headlineY: number
  titleY: number
  footerY: number
}
type HeadlineLayout = { size: number; lines: string[]; belowY: number }

type SceneRenderers = {
  [K in Slide['kind']]: (ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) => void
}

const sceneRenderers: SceneRenderers = {
  stat: (ctx, s, frame) => {
    const headline = layoutHeadline(ctx, frame, formatStat(s), (p) => formatStat(s, p))
    drawHeadline(ctx, frame, headline)
    if (s.detail) drawDetail(ctx, frame, s.detail, headline.belowY)
  },
  ranking: (ctx, s, frame) => {
    const headline = layoutHeadline(ctx, frame, topLabel(s))
    drawHeadline(ctx, frame, headline)
    drawBars(ctx, frame, s, headline.belowY)
  },
}

const renderScene = <K extends Slide['kind']>(
  kind: K,
  ctx: Ctx,
  scene: ByKind<Scene>[K],
  frame: Frame,
) => sceneRenderers[kind](ctx, scene, frame)

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3
const overshoot = 1.70158
const easeOutBack = (x: number) =>
  1 + (overshoot + 1) * (clamp(x) - 1) ** 3 + overshoot * (clamp(x) - 1) ** 2

function wrapText(ctx: Ctx, text: string, maxW: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.at(-1)
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= maxW)
      lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}

function headlineYFor(kind: Slide['kind'], w: number, h: number) {
  const needsRoomForBars = kind === 'ranking' && h <= w
  return h * (needsRoomForBars ? 0.36 : 0.45)
}

export function createRenderer(
  scenes: Scenes,
  tpl: Template,
  { w, h }: Format,
  { vendor, year }: { vendor: string; year: number },
): Render {
  const unit = Math.min(w, h) / 1080
  const maxW = w * 0.84
  const footerY = h - 100 * unit
  const footer = `OpenWrapped · ${vendor} ${year}`
  return (ctx, t) => {
    ctx.save()
    tpl.background(ctx, t, w, h)
    ctx.restore()

    const s = sceneAt(scenes, t)
    const sceneTime = t - s.start
    const fadeOut = clamp((s.duration - sceneTime) / 0.3)
    const headlineY = headlineYFor(s.kind, w, h)
    const frame = {
      tpl,
      w,
      unit,
      maxW,
      sceneTime,
      fadeOut,
      headlineY,
      titleY: headlineY - h * 0.15,
      footerY,
    }
    drawAccent(ctx, frame, s.kind === 'ranking' ? 0.45 : 0.9)
    drawProgressBars(ctx, scenes, t, tpl.fg, w, unit)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const slide = ease(sceneTime / 0.5)
    ctx.globalAlpha = slide * fadeOut
    ctx.fillStyle = tpl.muted
    ctx.font = `600 ${52 * unit}px ${tpl.font}`
    ctx.fillText(s.title, w / 2 - (1 - slide) * 160 * unit, frame.titleY, maxW)

    renderScene(s.kind, ctx, s, frame)
    const isClosing = s === scenes.at(-1)
    const leadsIntoClosing = s === scenes.at(-2)
    if (!isClosing) drawFooter(ctx, frame, footer, leadsIntoClosing)
    ctx.globalAlpha = 1
  }
}

function drawProgressBars(
  ctx: Ctx,
  scenes: Scenes,
  t: number,
  color: string,
  w: number,
  unit: number,
) {
  const gap = 8 * unit
  const barW = (w - 80 * unit - gap * (scenes.length - 1)) / scenes.length
  scenes.forEach((sc, i) => {
    const x = 40 * unit + i * (barW + gap)
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.fillRect(x, 40 * unit, barW, 6 * unit)
    ctx.fillStyle = color
    ctx.globalAlpha = 0.3
    ctx.fillRect(x, 40 * unit, barW, 6 * unit)
    ctx.globalAlpha = 1
    ctx.fillRect(x, 40 * unit, barW * clamp((t - sc.start) / sc.duration), 6 * unit)
  })
}

function fitHeadline(
  ctx: Ctx,
  text: string,
  font: string,
  maxW: number,
  maxH: number,
  unit: number,
) {
  for (let size = 200 * unit; ; size *= 0.9) {
    ctx.font = `800 ${size}px ${font}`
    const lines = wrapText(ctx, text, maxW)
    const fits =
      lines.length <= 2 &&
      lines.length * size * 1.1 <= maxH &&
      lines.every((l) => ctx.measureText(l).width <= maxW)
    if (fits || size < 70 * unit) return { size, lines }
  }
}

function drawFooter(
  ctx: Ctx,
  { tpl, w, unit, maxW, fadeOut, footerY }: Frame,
  text: string,
  fadesWithScene: boolean,
) {
  ctx.globalAlpha = fadesWithScene ? fadeOut : 1
  ctx.fillStyle = tpl.muted
  ctx.font = `600 ${30 * unit}px ${tpl.font}`
  ctx.fillText(text, w / 2, footerY, maxW)
}

function drawAccent(
  ctx: Ctx,
  { tpl, w, unit, sceneTime, fadeOut, headlineY: cy, titleY, footerY }: Frame,
  duration: number,
) {
  const e = (sceneTime - 0.25) / duration
  if (e <= 0 || e >= 1) return
  // The outer ticks stop short of the progress bars and the footer, and the ring passes behind the title band.
  const room = Math.min(cy - 70 * unit, footerY - 40 * unit - cy) / 1.35
  const r = 120 * unit + (room - 120 * unit) * ease(e)
  const cx = w / 2
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w, titleY - 40 * unit)
  ctx.rect(0, titleY + 40 * unit, w, footerY)
  ctx.clip()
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
  ctx.restore()
}

function layoutHeadline(
  ctx: Ctx,
  { tpl, unit, maxW, sceneTime, headlineY, titleY }: Frame,
  finalValue: string,
  countUp?: (p: number) => string,
): HeadlineLayout {
  const heightClearOfTitle = 2 * (headlineY - titleY - 40 * unit)
  // Fit the final value, not the counting one, so the size doesn't change while counting.
  const { size, lines: fitted } = fitHeadline(
    ctx,
    finalValue,
    tpl.font,
    maxW,
    heightClearOfTitle,
    unit,
  )
  const lines = countUp && fitted.length === 1 ? [countUp(ease((sceneTime - 0.3) / 1.2))] : fitted
  const top = headlineY - (lines.length - 1) * size * 0.55
  return { size, lines, belowY: top + (lines.length - 0.5) * size * 1.1 + 50 * unit }
}

function drawHeadline(
  ctx: Ctx,
  { tpl, w, sceneTime, fadeOut, maxW, headlineY }: Frame,
  { size, lines }: HeadlineLayout,
) {
  const pop = clamp((sceneTime - 0.3) / 0.5)
  const k = 0.6 + 0.4 * easeOutBack(pop)
  ctx.fillStyle = tpl.fg
  ctx.save()
  ctx.translate(w / 2, headlineY)
  ctx.scale(k, k)
  ctx.font = `800 ${size}px ${tpl.font}`
  ctx.globalAlpha = ease(pop / 0.5) * fadeOut
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.1, maxW))
  ctx.restore()
}

function drawDetail(
  ctx: Ctx,
  { tpl, w, unit, maxW, sceneTime, fadeOut }: Frame,
  detail: string,
  y: number,
) {
  ctx.fillStyle = tpl.fg
  ctx.font = `500 ${40 * unit}px ${tpl.font}`
  ctx.globalAlpha = ease((sceneTime - 0.9) / 0.4) * fadeOut * 0.9
  ctx.fillText(detail, w / 2, y, maxW)
}

function drawBars(
  ctx: Ctx,
  { tpl, w, unit, maxW, sceneTime, fadeOut, footerY }: Frame,
  s: RankingSlide,
  y: number,
) {
  const max = Math.max(...s.items.map((item) => item.count))
  const barsW = Math.min(maxW, 900 * unit)
  // A headline that wraps past the footer leaves no room; skip the bars rather than ask for negative sizes.
  const pitch = Math.min(110 * unit, (footerY - 50 * unit - y) / s.items.length)
  if (!(pitch > 0)) return
  const barH = pitch * 0.78
  const x = w / 2 - barsW / 2
  ctx.textAlign = 'left'
  ctx.font = `600 ${Math.min(40 * unit, barH * 0.5)}px ${tpl.font}`
  const lines = rankingLines(s)
  s.items.forEach(({ count }, i) => {
    const grow = ease((sceneTime - 0.7 - i * 0.12) / 0.7)
    const alpha = clamp(grow * 3) * fadeOut
    const top = y - 20 * unit + i * pitch
    // A dark glass track with a faint light tint: visible on black and on the Sunset sun alike, and dark enough
    // under white labels wherever the bar has not reached.
    ctx.globalAlpha = alpha
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.beginPath()
    ctx.roundRect(x, top, barsW, barH, barH / 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()
    ctx.fillStyle = tpl.accent
    ctx.beginPath()
    ctx.roundRect(x, top, (barsW * count * grow) / max, barH, barH / 2)
    ctx.fill()
    ctx.globalAlpha = alpha
    ctx.fillStyle = tpl.fg
    ctx.fillText(lines[i] ?? '', x + 28 * unit, top + barH / 2, barsW - 56 * unit)
  })
  ctx.textAlign = 'center'
}
