import type { ByKind, RankingSlide, StatSlide } from '../domain'
import { formatStat } from '../format'
import type { Format } from './formats'
import { type Pair, pairBefore, pairFor, theme } from './theme'
import {
  type Intro,
  type Outro,
  type Scene,
  type Scenes,
  sceneAt,
  sceneExitSeconds,
} from './timeline'

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Render = (ctx: Ctx, t: number) => void

type Frame = {
  pair: Pair
  w: number
  h: number
  unit: number
  safeW: number
  safeH: number
  sceneTime: number
  revealTime: number
  fadeOut: number
}

type SceneRenderers = {
  [K in Scene['kind']]: (ctx: Ctx, scene: ByKind<Scene>[K], frame: Frame) => void
}

const sceneRenderers: SceneRenderers = {
  intro: drawIntro,
  stat: drawStat,
  ranking: drawTopList,
  outro: drawOutro,
}

const renderScene = <K extends Scene['kind']>(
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
const degrees = (d: number) => (d * Math.PI) / 180
const popPeak = 1.05
const pop = (x: number) =>
  x < 0.6 ? 0.8 + (popPeak - 0.8) * ease(x / 0.6) : popPeak - (popPeak - 1) * ease((x - 0.6) / 0.4)
const settle = (x: number) => 0.85 + 0.15 * easeOutBack(x)
const settlePeak = Math.max(...Array.from({ length: 101 }, (_, i) => settle(i / 100)))
const shareHoldTime = 1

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

function balancedLines(ctx: Ctx, text: string, maxW: number) {
  const count = wrapText(ctx, text, maxW).length
  let [narrow, wide] = [0, maxW]
  for (let k = 0; k < 12; k++) {
    const mid = (narrow + wide) / 2
    if (wrapText(ctx, text, mid).length > count) narrow = mid
    else wide = mid
  }
  return wrapText(ctx, text, wide)
}

function stack(cy: number, gap: number, heights: (number | undefined)[]) {
  const shown = heights.filter((x) => x !== undefined)
  let y = cy - (shown.reduce((a, b) => a + b, 0) + gap * (shown.length - 1)) / 2
  return heights.map((x) => {
    if (x === undefined) return y
    y += x + gap
    return y - gap - x / 2
  })
}

export const cornerCardSize = 420
export const progressBarHeight = 6
/** Half a text line's box, in ems: the box spans this far above and below the line's middle. */
export const lineHalfHeight = 0.36
const { display, body, label: labelFont } = theme.fonts
const stagger = theme.motion.staggerMs / 1000

function drawBackground(ctx: Ctx, i: number, sceneTime: number, w: number, h: number) {
  const unit = Math.min(w, h) / 1080
  ctx.fillStyle = pairFor(i).bg
  ctx.fillRect(0, 0, w, h)
  const size = cornerCardSize * unit
  const showing = (Math.max(w, h) / Math.min(w, h) < 1.3 ? 150 : 216) * unit
  const [right, bottom] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ][i % 4] as [number, number]
  const out = (1 - easeOutBack(sceneTime / 0.6)) * size * 0.6 + size / 2 - showing
  const shadow = 14 * unit
  ctx.translate(right ? w + out : -out, bottom ? h + out : -out)
  ctx.rotate(degrees([-8, 6, -5, 8][i % 4] ?? 0))
  for (const [offset, fill] of [
    [shadow, theme.colors.ink],
    [0, pairBefore(i).bg],
  ] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(-size / 2 + offset, -size / 2 + offset, size, size, size * 0.2)
    ctx.fill()
  }
}

export function createRenderer(scenes: Scenes, { w, h }: Format): Render {
  const unit = Math.min(w, h) / 1080
  return (ctx, t) => {
    const s = sceneAt(scenes, t)
    const i = scenes.indexOf(s)
    const pair = pairFor(i)
    const isLast = i === scenes.length - 1
    const sceneTime = isLast ? Math.min(t - s.start, shareHoldTime) : t - s.start
    ctx.save()
    drawBackground(ctx, i, sceneTime, w, h)
    ctx.restore()

    const frame = {
      pair,
      w,
      h,
      unit,
      safeW: w * 0.8,
      safeH: h * 0.8,
      sceneTime,
      revealTime: sceneTime - s.leadIn,
      fadeOut: isLast ? 1 : clamp((s.duration - sceneTime) / sceneExitSeconds),
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    renderScene(s.kind, ctx, s, frame)
    ctx.globalAlpha = 1
    const wipe = clamp((sceneTime - s.duration + sceneExitSeconds) / sceneExitSeconds) ** 2
    const wipeRadius = wipe * Math.hypot(w / 2, h)
    if (wipe > 0 && !isLast) {
      ctx.save()
      ctx.beginPath()
      ctx.arc(w / 2, h, wipeRadius, 0, Math.PI * 2)
      ctx.clip()
      drawBackground(ctx, i + 1, sceneTime - s.duration, w, h)
      ctx.restore()
    }
    drawProgress(ctx, scenes, i, t, frame)
    const hasSitePill = s.kind === 'outro'
    const wipeCoversFooter = wipeRadius > footerLift * unit
    if (!hasSitePill) drawFooter(ctx, frame, wipeCoversFooter ? pairFor(i + 1) : pair)
  }
}

export const footerLift = 56

function drawFooter(ctx: Ctx, { w, h, unit }: Frame, { text, bg }: Pair) {
  ctx.globalAlpha = 1
  drawPill(ctx, unit, 'openwrapped.com', w / 2, h - footerLift * unit, text, bg)
}

function drawProgress(
  ctx: Ctx,
  scenes: Scenes,
  current: number,
  t: number,
  { pair, w, unit }: Frame,
) {
  const gap = 8 * unit
  const barW = (w - 80 * unit - gap * (scenes.length - 1)) / scenes.length
  ctx.fillStyle = pair.text
  scenes.forEach((sc, i) => {
    const x = 40 * unit + i * (barW + gap)
    ctx.globalAlpha = 0.3
    ctx.fillRect(x, 40 * unit, barW, progressBarHeight * unit)
    const filled = i < current ? 1 : i === current ? clamp((t - sc.start) / sc.duration) : 0
    ctx.globalAlpha = 1
    if (filled > 0) ctx.fillRect(x, 40 * unit, barW * filled, progressBarHeight * unit)
  })
}

function drawTitle(
  ctx: Ctx,
  { pair, w, unit, safeW, sceneTime, fadeOut }: Frame,
  text: string,
  y: number,
  font = `600 ${52 * unit}px ${body}`,
) {
  const rise = ease(sceneTime / 0.5)
  ctx.globalAlpha = rise * fadeOut
  ctx.fillStyle = pair.text
  ctx.font = font
  ctx.fillText(text, w / 2, y + (1 - rise) * 24 * unit, safeW)
}

const labelSize = 56

function drawLabel(ctx: Ctx, frame: Frame, text: string, y: number) {
  const size = labelSize * frame.unit
  const tracking = size * 0.06
  ctx.save()
  ctx.letterSpacing = `${tracking}px`
  // Canvas tracks after the last glyph too, so centred text sits half a tracking left without this.
  ctx.translate(tracking / 2, 0)
  drawTitle(
    ctx,
    { ...frame, safeW: frame.safeW - tracking },
    text.toUpperCase(),
    y,
    `700 ${size}px ${display}`,
  )
  ctx.restore()
}

function drawLead(ctx: Ctx, frame: Frame, lead: string, labelY: number) {
  const { pair, w, h, unit, safeW, sceneTime, revealTime, fadeOut } = frame
  if (revealTime >= 0.3) return
  let size = 112 * unit
  let lines: string[]
  for (;;) {
    ctx.font = `700 ${size}px ${display}`
    lines = balancedLines(ctx, lead, safeW)
    if (lines.length <= 3 || size <= 64 * unit) break
    size = Math.max(64 * unit, size * 0.92)
  }
  const away = ease(revealTime / 0.3)
  ctx.globalAlpha = ease(sceneTime / 0.5) * (1 - away) * fadeOut
  ctx.fillStyle = pair.text
  const clearOfLabel = labelY + (labelSize / 2 + 44) * unit + size * lineHalfHeight
  const top =
    Math.max(h / 2 - ((lines.length - 1) * size * 1.15) / 2, clearOfLabel) - away * 40 * unit
  lines.forEach((l, i) => {
    ctx.fillText(l, w / 2, top + i * size * 1.15, safeW)
  })
}

type Blocks = NonNullable<StatSlide['blocks']>
type ChartLayout = {
  pitch: number
  rows: number
  heights: number[]
  labels: boolean
  h: number
  litColumn: number
  onOffRow: boolean
  perRow: number
}

const chartTint = 'rgba(27,16,48,0.2)'
const chartMinRows = 3
const chartMinPitch = 44
const onOffRowMax = 16
const lightUpTime = 1.5

function layoutChart({ unit, safeW }: Frame, blocks: Blocks, maxH: number): ChartLayout {
  const peak = Math.max(...blocks.map((b) => b.count))
  const onOffRow = peak <= 1
  const maxRows = Math.min(8, Math.max(chartMinRows, Math.floor(maxH / (chartMinPitch * unit)) - 1))
  const scale = Math.min(1, maxRows / peak)
  const heights = blocks.map((b) =>
    onOffRow ? 1 : b.count > 0 ? Math.max(1, Math.round(b.count * scale)) : 0,
  )
  const perRow = onOffRow ? Math.min(blocks.length, onOffRowMax) : blocks.length
  const rows = onOffRow ? Math.ceil(blocks.length / perRow) : Math.max(1, ...heights)
  const pitch = Math.min(64 * unit, (safeW * 0.9) / perRow, maxH / (rows + 1))
  const labels = pitch >= 40 * unit && (!onOffRow || rows === 1)
  const h = (rows + (labels ? 1 : 0)) * pitch
  const litColumn = blocks.findIndex((b) => b.highlight)
  return { pitch, rows, heights, labels, h, litColumn, onOffRow, perRow }
}

function drawChart(ctx: Ctx, frame: Frame, blocks: Blocks, layout: ChartLayout, cy: number) {
  const { pair, w, unit, revealTime, fadeOut } = frame
  if (revealTime <= 0) return
  const { pitch, rows, heights, labels, h, litColumn, onOffRow, perRow } = layout
  const side = pitch * 0.82
  const left = w / 2 - (perRow * pitch) / 2 + (pitch - side) / 2
  const floor = cy - h / 2 + rows * pitch - (pitch - side) / 2
  const shown = ease(revealTime / 0.3) * fadeOut
  const square = (x: number, row: number, fill: string, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, floor - (row + 1) * pitch + (pitch - side), side, side, side * 0.2)
    ctx.fill()
  }
  const step = Math.min(stagger, lightUpTime / blocks.filter((b) => b.count > 0).length)
  let lit = 0
  blocks.forEach((b, i) => {
    const x = left + (i % perRow) * pitch
    if (onOffRow) {
      const row = rows - 1 - Math.floor(i / perRow)
      square(x, row, chartTint, shown)
      const p = b.count > 0 ? clamp((revealTime - 0.5 - lit++ * step) / 0.2) : 0
      if (p > 0) square(x, row, pair.accent, ease(p) * fadeOut)
    } else {
      const grown = Math.ceil((heights[i] ?? 0) * ease((revealTime - 0.5 - i * stagger) / 0.4))
      for (let row = 0; row < grown; row++)
        square(x, row, i === litColumn ? pair.text : chartTint, shown)
    }
    if (labels) {
      ctx.globalAlpha = shown
      ctx.fillStyle = pair.text
      ctx.font = labelFont(Math.min(30 * unit, pitch * 0.6))
      ctx.fillText(b.label, x + side / 2, floor + pitch / 2 + (pitch - side) / 2)
    }
  })
}

type CardLayout = { size: number; lines: string[]; w: number; h: number; boundsH: number }

function fitCard(
  ctx: Ctx,
  frame: Frame,
  text: string,
  maxSize: number,
  maxBoundsH: number,
  tilt: number,
) {
  const [sin, cos] = [Math.abs(Math.sin(tilt)), Math.cos(tilt)]
  for (let size = maxSize * frame.unit; ; size *= 0.92) {
    ctx.font = `700 ${size}px ${display}`
    const pad = size * 0.3
    const lines = balancedLines(ctx, text.slice(0, maxChars), frame.safeW * 0.9 - 2 * pad)
    const textW = Math.max(...lines.map((l) => ctx.measureText(l).width))
    const h = lines.length * size * 1.05 + 1.6 * pad
    const w = Math.max(textW + 2 * pad, h * 1.3)
    const boundsW = (w * cos + h * sin) * popPeak
    const boundsH = (h * cos + w * sin) * popPeak
    const fits = lines.length <= 2 && boundsW <= frame.safeW && boundsH <= maxBoundsH
    if (fits || !(size >= 40 * frame.unit)) return { size, lines, w, h, boundsH }
  }
}

function drawCard(
  ctx: Ctx,
  { pair, w: frameW, unit, revealTime, fadeOut }: Frame,
  { size, lines, w, h }: CardLayout,
  y: number,
  tilt: number,
) {
  const p = clamp((revealTime - 0.1) / 0.6)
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
  lines.forEach((l, i) => {
    ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * size * 1.05, w)
  })
  ctx.restore()
}

const pillFont = (unit: number) => `700 ${32 * unit}px ${body}`
const pillPad = 56

function drawPill(
  ctx: Ctx,
  unit: number,
  text: string,
  x: number,
  y: number,
  fill: string,
  ink: string,
) {
  ctx.font = pillFont(unit)
  const w = ctx.measureText(text).width + pillPad * unit
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y - 32 * unit, w, 64 * unit, 32 * unit)
  ctx.fill()
  ctx.fillStyle = ink
  ctx.fillText(text, x, y)
}

function drawIntro(ctx: Ctx, s: Intro, frame: Frame) {
  const { h, unit, safeH } = frame
  const [titleH, gap] = [110 * unit, 48 * unit]
  const card = fitCard(ctx, frame, s.value, 220, safeH - titleH - gap, degrees(3))
  const [titleY, cardY] = stack(h / 2, gap, [titleH, card.boundsH]) as [number, number]
  drawTitle(ctx, frame, s.title, titleY, `700 ${titleH}px ${display}`)
  drawCard(ctx, frame, card, cardY, degrees(3))
}

function drawOutro(ctx: Ctx, s: Outro, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, sceneTime } = frame
  const [headingH, titleH, pillH, rowGap, gap] = [
    88 * unit,
    labelSize * unit,
    64 * unit,
    16 * unit,
    // 35, not 40, so the taller label leaves the heading where it was, clear of the corner card.
    35 * unit,
  ]

  ctx.font = pillFont(unit)
  const pad = pillPad * unit
  const tops = s.tops.map((label) => {
    const text = truncate(ctx, label, safeW * 0.8 - pad)
    return { text, w: ctx.measureText(text).width + pad }
  })
  const rows: (typeof tops)[] = []
  for (const top of tops) {
    const row = rows.at(-1)
    const used = row?.reduce((sum, t) => sum + t.w + rowGap, 0) ?? Infinity
    if (row && used + top.w <= safeW) row.push(top)
    else rows.push([top])
  }
  const topsH = rows.length ? rows.length * (pillH + rowGap) - rowGap : 0

  const tilt = degrees(-2)
  const value = s.stat ? formatStat(s.stat) : ''
  const fixed = headingH + pillH + topsH + (s.stat ? titleH + gap : 0) + 4 * gap
  const card = s.stat ? fitCard(ctx, frame, value, 220, safeH - fixed, tilt) : undefined
  const [headingY, titleY, cardY, topsY, linkY] = stack(h / 2, gap, [
    headingH,
    s.stat ? titleH : undefined,
    card?.boundsH,
    rows.length ? topsH : undefined,
    pillH,
  ]) as [number, number, number, number, number]

  ctx.font = `700 ${headingH}px ${display}`
  // fillText's maxWidth squeezes the glyphs sideways, so a long profile name shrinks the font instead.
  const headingSize = Math.max(
    40 * unit,
    Math.min(headingH, (headingH * safeW) / ctx.measureText(s.title).width),
  )
  drawTitle(ctx, frame, s.title, headingY, `700 ${headingSize}px ${display}`)
  if (s.stat && card) {
    drawLabel(ctx, frame, s.stat.title, titleY)
    drawCard(ctx, frame, card, cardY, tilt)
  }
  let j = 0
  rows.forEach((row, r) => {
    const rowW = row.reduce((sum, t) => sum + t.w, 0) + rowGap * (row.length - 1)
    let x = w / 2 - rowW / 2
    for (const top of row) {
      ctx.globalAlpha = ease((sceneTime - 0.4 - j++ * stagger) / 0.3)
      drawPill(
        ctx,
        unit,
        top.text,
        x + top.w / 2,
        topsY - topsH / 2 + r * (pillH + rowGap) + pillH / 2,
        tintFor(pair),
        pair.text,
      )
      x += top.w + rowGap
    }
  })
  ctx.globalAlpha = ease((sceneTime - 0.6) / 0.3)
  drawPill(ctx, unit, 'openwrapped.com', w / 2, linkY, pair.text, pair.bg)
}

/** Up to two balanced lines, the second cut with an ellipsis if the text runs longer. */
function detailLines(ctx: Ctx, text: string, maxW: number) {
  const [first = '', ...rest] = balancedLines(ctx, text, maxW)
  return [first, ...(rest.length ? [rest.join(' ')] : [])].map((l) => truncate(ctx, l, maxW))
}

function drawStat(ctx: Ctx, s: StatSlide, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, revealTime, fadeOut } = frame
  const detailFont = `500 ${40 * unit}px ${body}`
  const detailLineH = 48 * unit
  ctx.font = detailFont
  const details = s.detail ? detailLines(ctx, s.detail, safeW) : []
  const [labelH, badgeH, gap] = [labelSize * unit, 64 * unit, 44 * unit]
  const detailH = 40 * unit + (details.length - 1) * detailLineH
  const tilt = degrees(s.funFact ? 4 : -3)
  const fixed = labelH + (s.detail ? detailH + gap : 0) + (s.funFact ? badgeH + gap : 0) + gap
  const blocks = s.blocks?.length ? s.blocks : undefined
  // The card is sized first and leaves the chart room for its fewest rows plus a row of labels.
  const chartRoom = blocks ? (chartMinRows + 1) * chartMinPitch * unit + gap : 0
  const cornerRoom = s.funFact ? 0 : 2 * 80 * unit
  const card = fitCard(
    ctx,
    frame,
    formatStat(s),
    s.funFact ? 150 : 360,
    safeH - fixed - chartRoom - cornerRoom,
    tilt,
  )
  const chart =
    blocks &&
    layoutChart(
      frame,
      blocks,
      Math.max(0, Math.min(9 * 64 * unit, safeH - fixed - card.boundsH - gap)),
    )
  const [badgeY, labelY, cardY, chartY, detailY] = stack(h / 2, gap, [
    s.funFact ? badgeH : undefined,
    labelH,
    card.boundsH,
    chart?.h,
    s.detail ? detailH : undefined,
  ]) as [number, number, number, number, number]

  drawLabel(ctx, frame, s.title, labelY)
  if (s.lead) drawLead(ctx, frame, s.lead, labelY)
  if (revealTime <= 0) return
  if (s.funFact) {
    ctx.globalAlpha = ease(revealTime / 0.4) * fadeOut
    drawPill(ctx, unit, 'Fun fact', w / 2, badgeY, pair.text, pair.bg)
  }
  const counting =
    card.lines.length === 1 ? [formatStat(s, ease((revealTime - 0.3) / 1.2))] : card.lines
  drawCard(ctx, frame, { ...card, lines: counting }, cardY, tilt)
  if (blocks && chart) drawChart(ctx, frame, blocks, chart, chartY)
  if (s.detail) {
    ctx.globalAlpha = ease((revealTime - 0.9) / 0.4) * fadeOut
    ctx.fillStyle = pair.text
    ctx.font = detailFont
    details.forEach((line, i) => {
      ctx.fillText(line, w / 2, detailY + (i - (details.length - 1) / 2) * detailLineH, safeW)
    })
  }
}

const maxChars = 200

function truncate(ctx: Ctx, text: string, maxW: number) {
  if (ctx.measureText(text).width <= maxW) return text
  let cut = text.slice(0, maxChars)
  while (cut && ctx.measureText(`${cut}\u2026`).width > maxW) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}\u2026`
}

const tintFor = ({ text }: Pair) =>
  text === theme.colors.ink ? 'rgba(255,255,255,0.4)' : 'rgba(27,16,48,0.25)'

function drawTopList(ctx: Ctx, s: RankingSlide, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, revealTime, fadeOut } = frame
  const [labelH, gap] = [labelSize * unit, 44 * unit]
  const portrait = h > w
  const pitch = Math.min((portrait ? 176 : 128) * unit, (safeH - labelH - gap) / s.items.length)
  const pillH = pitch * 0.8
  const listH = s.items.length * pitch - (pitch - pillH)
  const [labelY, listY] = stack(h / 2, gap, [labelH, listH]) as [number, number]
  const pillW = Math.min(safeW / settlePeak, 960 * unit)
  // No wider than the list, so a long title can't reach under a corner card in landscape.
  drawLabel(ctx, { ...frame, safeW: pillW }, s.title, labelY)
  if (s.lead) drawLead(ctx, frame, s.lead, labelY)

  const size = Math.min((portrait ? 46 : 42) * unit, pillH * 0.42)
  const pad = Math.min(pillH * 0.45, size * 1.1)
  s.items.forEach(({ label, count }, i) => {
    const p = clamp((revealTime - 0.35 - i * stagger) / 0.5)
    if (p <= 0) return
    const k = settle(p)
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
}
