import type { ByKind, Slide } from '../domain'
import { formatStat, rankingLines, topLabel } from '../format'
import type { Format } from './formats'
import type { Template } from './templates'
import { sceneAt, type Scene, type Scenes } from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

type Frame = {
  tpl: Template
  w: number
  h: number
  unit: number
  maxW: number
  sceneTime: number
  fadeOut: number
}

type SceneRenderers = {
  [K in Slide['kind']]: (ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) => void
}

const sceneRenderers: SceneRenderers = {
  stat: (ctx, s, frame) =>
    drawHeadline(ctx, frame, formatStat(s), s.detail ? [s.detail] : [], (p) => formatStat(s, p)),
  ranking: (ctx, s, frame) => drawHeadline(ctx, frame, topLabel(s), rankingLines(s)),
}

const renderScene = <K extends Slide['kind']>(
  kind: K,
  ctx: Ctx,
  scene: ByKind<Scene>[K],
  frame: Frame,
) => sceneRenderers[kind](ctx, scene, frame)

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3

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

export function createRenderer(scenes: Scenes, tpl: Template, { w, h }: Format): Render {
  const unit = Math.min(w, h) / 1080
  const maxW = w * 0.84
  return (ctx, t) => {
    tpl.background(ctx, t, w, h)
    drawProgressBars(ctx, scenes, t, tpl.fg, w, unit)

    const s = sceneAt(scenes, t)
    const sceneTime = t - s.start
    const fadeOut = clamp((s.duration - sceneTime) / 0.3)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    ctx.globalAlpha = ease(sceneTime / 0.4) * fadeOut
    ctx.fillStyle = tpl.muted
    ctx.font = `600 ${52 * unit}px ${tpl.font}`
    ctx.fillText(s.title, w / 2, h * 0.3, maxW)

    renderScene(s.kind, ctx, s, { tpl, w, h, unit, maxW, sceneTime, fadeOut })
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
  ctx.fillStyle = color
  scenes.forEach((sc, i) => {
    const x = 40 * unit + i * (barW + gap)
    ctx.globalAlpha = 0.3
    ctx.fillRect(x, 40 * unit, barW, 6 * unit)
    ctx.globalAlpha = 1
    ctx.fillRect(x, 40 * unit, barW * clamp((t - sc.start) / sc.duration), 6 * unit)
  })
}

function fitHeadline(ctx: Ctx, text: string, font: string, maxW: number, unit: number) {
  for (let size = 200 * unit; ; size *= 0.9) {
    ctx.font = `800 ${size}px ${font}`
    const lines = wrapText(ctx, text, maxW)
    if (
      (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxW)) ||
      size < 70 * unit
    )
      return { size, lines }
  }
}

function drawHeadline(
  ctx: Ctx,
  { tpl, w, h, unit, maxW, sceneTime, fadeOut }: Frame,
  finalValue: string,
  detail: string[],
  countUp?: (p: number) => string,
) {
  // Fit the final value, not the counting one, so the size doesn't change while counting.
  const { size, lines: fitted } = fitHeadline(ctx, finalValue, tpl.font, maxW, unit)
  const fitsOneLine = fitted.length === 1
  const lines = countUp && fitsOneLine ? [countUp(ease((sceneTime - 0.3) / 1.2))] : fitted
  const p = ease((sceneTime - 0.3) / 0.6)
  const top = h * 0.45 - (lines.length - 1) * size * 0.55 + (1 - p) * 60 * unit
  ctx.font = `800 ${size}px ${tpl.font}`
  ctx.globalAlpha = p * fadeOut
  ctx.fillStyle = tpl.fg
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + i * size * 1.1, maxW))

  ctx.font = `500 ${40 * unit}px ${tpl.font}`
  const y = top + (lines.length - 0.5) * size * 1.1 + 50 * unit
  detail.forEach((line, i) => {
    ctx.globalAlpha = ease((sceneTime - 0.9 - i * 0.15) / 0.4) * fadeOut * 0.9
    ctx.fillText(line, w / 2, y + i * 58 * unit, maxW)
  })
}
