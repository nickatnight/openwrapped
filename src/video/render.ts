import type { ByKind, RankingSlide, Slide } from '../domain'
import { formatStat, rankingLines, topLabel } from '../format'
import type { Format } from './formats'
import { type Pair, pairFor, theme } from './theme'
import { type Scene, sceneAt, type Scenes } from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

type Frame = {
  pair: Pair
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

const wipeTime = 0.3
const { display, body } = theme.fonts

// Blobs tint toward the opposite of the text colour, so they can only raise text contrast.
function drawBackground(ctx: Ctx, { bg, text }: Pair, t: number, w: number, h: number) {
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  const tint = text === theme.colors.ink ? '255,255,255' : '27,16,48'
  for (const i of [0, 1]) {
    const x = w * (0.15 + 0.7 * i + 0.08 * Math.sin(t * 0.25 + i * 2))
    const y = h * (0.2 + 0.6 * i + 0.06 * Math.cos(t * 0.2 + i * 3))
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(w, h) * 0.45)
    g.addColorStop(0, `rgba(${tint},0.22)`)
    g.addColorStop(1, `rgba(${tint},0)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
}

export function createRenderer(
  scenes: Scenes,
  { w, h }: Format,
  { vendor, year }: { vendor: string; year: number },
): Render {
  const unit = Math.min(w, h) / 1080
  const maxW = w * 0.84
  const footerY = h - 100 * unit
  const footer = `OpenWrapped · ${vendor} ${year}`
  return (ctx, t) => {
    const s = sceneAt(scenes, t)
    const i = scenes.indexOf(s)
    const pair = pairFor(i)
    const sceneTime = t - s.start
    ctx.save()
    drawBackground(ctx, pair, t, w, h)
    // The next colour grows from the bottom edge, ease-in, so it is still small while this scene's text fades.
    const wipe = clamp((sceneTime - s.duration + wipeTime) / wipeTime) ** 2
    if (wipe > 0 && i < scenes.length - 1) {
      ctx.beginPath()
      ctx.arc(w / 2, h, wipe * Math.hypot(w / 2, h), 0, Math.PI * 2)
      ctx.clip()
      drawBackground(ctx, pairFor(i + 1), t, w, h)
    }
    ctx.restore()

    const fadeOut = clamp((s.duration - sceneTime) / 0.3)
    const headlineY = headlineYFor(s.kind, w, h)
    const frame = {
      pair,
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
    drawProgressBars(ctx, scenes, t, pair.text, w, unit)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const slide = ease(sceneTime / 0.5)
    ctx.globalAlpha = slide * fadeOut
    ctx.fillStyle = pair.text
    ctx.font = `600 ${52 * unit}px ${body}`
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

function fitHeadline(ctx: Ctx, text: string, maxW: number, maxH: number, unit: number) {
  for (let size = 200 * unit; ; size *= 0.9) {
    ctx.font = `700 ${size}px ${display}`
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
  { pair, w, unit, maxW, fadeOut, footerY }: Frame,
  text: string,
  fadesWithScene: boolean,
) {
  ctx.globalAlpha = fadesWithScene ? fadeOut : 1
  ctx.fillStyle = pair.text
  ctx.font = `600 ${30 * unit}px ${body}`
  ctx.fillText(text, w / 2, footerY, maxW)
}

function drawAccent(
  ctx: Ctx,
  { pair, w, unit, sceneTime, fadeOut, headlineY: cy, titleY, footerY }: Frame,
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
  ctx.strokeStyle = pair.text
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
  { unit, maxW, sceneTime, headlineY, titleY }: Frame,
  finalValue: string,
  countUp?: (p: number) => string,
): HeadlineLayout {
  const heightClearOfTitle = 2 * (headlineY - titleY - 40 * unit)
  // Fit the final value, not the counting one, so the size doesn't change while counting.
  const { size, lines: fitted } = fitHeadline(ctx, finalValue, maxW, heightClearOfTitle, unit)
  const lines = countUp && fitted.length === 1 ? [countUp(ease((sceneTime - 0.3) / 1.2))] : fitted
  const top = headlineY - (lines.length - 1) * size * 0.55
  return { size, lines, belowY: top + (lines.length - 0.5) * size * 1.1 + 50 * unit }
}

function drawHeadline(
  ctx: Ctx,
  { pair, w, sceneTime, fadeOut, maxW, headlineY }: Frame,
  { size, lines }: HeadlineLayout,
) {
  const pop = clamp((sceneTime - 0.3) / 0.5)
  const k = 0.6 + 0.4 * easeOutBack(pop)
  ctx.fillStyle = pair.text
  ctx.save()
  ctx.translate(w / 2, headlineY)
  ctx.scale(k, k)
  ctx.font = `700 ${size}px ${display}`
  ctx.globalAlpha = ease(pop / 0.5) * fadeOut
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.1, maxW))
  ctx.restore()
}

function drawDetail(
  ctx: Ctx,
  { pair, w, unit, maxW, sceneTime, fadeOut }: Frame,
  detail: string,
  y: number,
) {
  ctx.fillStyle = pair.text
  ctx.font = `500 ${40 * unit}px ${body}`
  ctx.globalAlpha = ease((sceneTime - 0.9) / 0.4) * fadeOut * 0.9
  ctx.fillText(detail, w / 2, y, maxW)
}

function drawBars(
  ctx: Ctx,
  { pair, w, unit, maxW, sceneTime, fadeOut, footerY }: Frame,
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
  ctx.font = `600 ${Math.min(40 * unit, barH * 0.5)}px ${body}`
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
    ctx.fillStyle = pair.accent
    ctx.beginPath()
    ctx.roundRect(x, top, (barsW * count * grow) / max, barH, barH / 2)
    ctx.fill()
    ctx.globalAlpha = alpha
    ctx.fillStyle = pair.text
    ctx.fillText(lines[i] ?? '', x + 28 * unit, top + barH / 2, barsW - 56 * unit)
  })
  ctx.textAlign = 'center'
}
