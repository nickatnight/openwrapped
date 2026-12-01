import type { ByKind, RankingSlide, Slide, StatSlide } from '../domain'
import { formatStat } from '../format'
import type { Format } from './formats'
import { type Pair, pairFor, theme } from './theme'
import { type Scene, sceneAt, type Scenes } from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

type Frame = {
  pair: Pair
  w: number
  h: number
  unit: number
  /** Scene content stays inside a 10% margin on every side, clear of social app chrome. */
  safeW: number
  safeH: number
  sceneTime: number
  fadeOut: number
}

type SceneRenderers = {
  [K in Slide['kind']]: (ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) => void
}

const sceneRenderers: SceneRenderers = {
  stat: drawStat,
  ranking: drawTopList,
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
// The design's spring pop, 0.8 → 1.05 → 1, as two eased legs.
const pop = (x: number) =>
  x < 0.6 ? 0.8 + 0.25 * ease(x / 0.6) : 1.05 - 0.05 * ease((x - 0.6) / 0.4)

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

/** Centres for blocks of the given heights stacked around cy; a 0 height takes no room and no gap. */
function stack(cy: number, gap: number, heights: number[]) {
  const shown = heights.filter((x) => x > 0)
  let y = cy - (shown.reduce((a, b) => a + b, 0) + gap * (shown.length - 1)) / 2
  return heights.map((x) => {
    if (!x) return y
    y += x + gap
    return y - gap - x / 2
  })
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

export function createRenderer(scenes: Scenes, { w, h }: Format): Render {
  const unit = Math.min(w, h) / 1080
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

    const frame = {
      pair,
      w,
      h,
      unit,
      safeW: w * 0.8,
      safeH: h * 0.8,
      sceneTime,
      fadeOut: clamp((s.duration - sceneTime) / 0.3),
    }
    drawProgressBars(ctx, scenes, t, pair.text, w, unit)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    renderScene(s.kind, ctx, s, frame)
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

/** Small text in the body face, rising into place as the scene starts. */
function drawTitle(
  ctx: Ctx,
  { pair, w, unit, safeW, sceneTime, fadeOut }: Frame,
  text: string,
  y: number,
) {
  const rise = ease(sceneTime / 0.5)
  ctx.globalAlpha = rise * fadeOut
  ctx.fillStyle = pair.text
  ctx.font = `600 ${52 * unit}px ${body}`
  ctx.fillText(text, w / 2, y + (1 - rise) * 24 * unit, safeW)
}

type CardLayout = { size: number; lines: string[]; w: number; h: number; boxH: number }

/**
 * The biggest type for `text` whose card, tilted and at the pop's 1.05 peak, fits the safe width and `maxBoxH`.
 * boxH is the tilted card's upright height, which is what the layout stacks.
 */
function fitCard(
  ctx: Ctx,
  frame: Frame,
  text: string,
  maxSize: number,
  maxBoxH: number,
  tilt: number,
) {
  const [sin, cos] = [Math.abs(Math.sin(tilt)), Math.cos(tilt)]
  for (let size = maxSize * frame.unit; ; size *= 0.92) {
    ctx.font = `700 ${size}px ${display}`
    const pad = size * 0.3
    const lines = wrapText(ctx, text, frame.safeW * 0.85 - 2 * pad)
    const textW = Math.max(...lines.map((l) => ctx.measureText(l).width))
    const h = lines.length * size * 1.05 + 1.6 * pad
    const w = Math.max(textW + 2 * pad, h * 1.3)
    const boxW = (w * cos + h * sin) * 1.05
    const boxH = (h * cos + w * sin) * 1.05
    if ((lines.length <= 2 && boxW <= frame.safeW && boxH <= maxBoxH) || !(size >= 40 * frame.unit))
      return { size, lines, w, h, boxH }
  }
}

/** A tilted accent card with soft shadow, popping in, with `lines` of display type on it. */
function drawCard(
  ctx: Ctx,
  { pair, w: frameW, unit, sceneTime, fadeOut }: Frame,
  { size, lines, w, h }: CardLayout,
  y: number,
  tilt: number,
) {
  const p = clamp((sceneTime - 0.1) / 0.6)
  if (p <= 0) return
  ctx.save()
  ctx.translate(frameW / 2, y)
  ctx.rotate(tilt)
  ctx.scale(pop(p), pop(p))
  ctx.globalAlpha = ease(p / 0.25) * fadeOut
  ctx.shadowColor = 'rgba(27,16,48,0.28)'
  ctx.shadowBlur = 48 * unit
  ctx.shadowOffsetY = 20 * unit
  ctx.fillStyle = pair.accent
  ctx.beginPath()
  ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(theme.radius.card * unit, h / 2))
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.fillStyle = pair.onAccent
  ctx.font = `700 ${size}px ${display}`
  lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.05, w))
  ctx.restore()
}

/** A pill of body text: `fill` behind, `ink` on it, centred on (x, y). Returns its width. */
function drawPill(
  ctx: Ctx,
  unit: number,
  text: string,
  x: number,
  y: number,
  fill: string,
  ink: string,
) {
  ctx.font = `700 ${32 * unit}px ${body}`
  const w = ctx.measureText(text).width + 56 * unit
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - 32 * unit, w, 64 * unit, 32 * unit)
  ctx.fill()
  ctx.fillStyle = ink
  ctx.fillText(text, x, y)
  return w
}

// A big number fills the frame; a fun fact is a smaller card under its own pill, tilted the other way.
function drawStat(ctx: Ctx, s: StatSlide, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, sceneTime, fadeOut } = frame
  const [titleH, detailH, badgeH, gap] = [52 * unit, 40 * unit, 64 * unit, 44 * unit]
  const tilt = ((s.fact ? 4 : -3) * Math.PI) / 180
  const fixed = titleH + (s.detail ? detailH + gap : 0) + (s.fact ? badgeH + gap : 0) + gap
  const card = fitCard(ctx, frame, formatStat(s), s.fact ? 150 : 360, safeH - fixed, tilt)
  const [badgeY, titleY, cardY, detailY] = stack(h / 2, gap, [
    s.fact ? badgeH : 0,
    titleH,
    card.boxH,
    s.detail ? detailH : 0,
  ]) as [number, number, number, number]

  if (s.fact) {
    ctx.globalAlpha = ease(sceneTime / 0.4) * fadeOut
    drawPill(ctx, unit, 'Fun fact', w / 2, badgeY, pair.text, pair.bg)
  }
  drawTitle(ctx, frame, s.title, titleY)
  // Fit the final value, not the counting one, so the card doesn't change size while counting.
  const counting =
    card.lines.length === 1 ? [formatStat(s, ease((sceneTime - 0.3) / 1.2))] : card.lines
  drawCard(ctx, frame, { ...card, lines: counting }, cardY, tilt)
  if (s.detail) {
    ctx.globalAlpha = ease((sceneTime - 0.9) / 0.4) * fadeOut
    ctx.fillStyle = pair.text
    ctx.font = `500 ${40 * unit}px ${body}`
    ctx.fillText(s.detail, w / 2, detailY, safeW)
  }
}

/** `text`, cut with an ellipsis if needed so that it fits `maxW` in the current font. */
function truncate(ctx: Ctx, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text
  let cut = text
  while (cut && ctx.measureText(`${cut}\u2026`).width > maxW) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}\u2026`
}

// Quieter pills tint toward the opposite of the text colour, so the text on them only gains contrast.
const tintFor = ({ text }: Pair) =>
  text === theme.colors.ink ? 'rgba(255,255,255,0.4)' : 'rgba(27,16,48,0.25)'

function drawTopList(ctx: Ctx, s: RankingSlide, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, sceneTime, fadeOut } = frame
  const [titleH, gap] = [52 * unit, 44 * unit]
  const pitch = Math.min(128 * unit, (safeH - titleH - gap) / s.items.length)
  const pillH = pitch * 0.8
  const listH = s.items.length * pitch - (pitch - pillH)
  const [titleY, listY] = stack(h / 2, gap, [titleH, listH]) as [number, number]
  drawTitle(ctx, frame, s.title, titleY)

  // Leaves room for the settle's overshoot past full width.
  const pillW = Math.min(safeW / 1.03, 960 * unit)
  const pad = pillH * 0.45
  const size = Math.min(42 * unit, pillH * 0.42)
  s.items.forEach(({ label, count }, i) => {
    const p = clamp((sceneTime - 0.35 - (i * theme.motion.staggerMs) / 1000) / 0.5)
    if (p <= 0) return
    const k = 0.85 + 0.15 * easeOutBack(p)
    const [fill, ink] = i === 0 ? [pair.accent, pair.onAccent] : [tintFor(pair), pair.text]
    ctx.save()
    ctx.translate(w / 2, listY - listH / 2 + i * pitch + pillH / 2)
    ctx.scale(k, k)
    ctx.globalAlpha = ease(p / 0.4) * fadeOut
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(-pillW / 2, -pillH / 2, pillW, pillH, pillH / 2)
    ctx.fill()
    ctx.fillStyle = ink
    const left = -pillW / 2 + pad
    ctx.textAlign = 'left'
    ctx.font = `700 ${size * 1.15}px ${display}`
    ctx.fillText(`${i + 1}`, left, 0)
    const countText = `${count} ${s.unit}`
    ctx.font = `700 ${size}px ${body}`
    const countW = ctx.measureText(countText).width
    ctx.font = `600 ${size}px ${body}`
    const labelX = left + size * 1.6
    ctx.fillText(truncate(ctx, label, pillW / 2 - pad - countW - size * 0.8 - labelX), labelX, 0)
    ctx.textAlign = 'right'
    ctx.font = `700 ${size}px ${body}`
    ctx.fillText(countText, pillW / 2 - pad, 0)
    ctx.restore()
  })
  ctx.textAlign = 'center'
}
