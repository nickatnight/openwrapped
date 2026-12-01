import type { ByKind, RankingSlide, StatSlide } from '../domain'
import { formatStat } from '../format'
import type { Format } from './formats'
import { type Pair, pairFor, theme } from './theme'
import { type Intro, type Outro, type Scene, sceneAt, type Scenes } from './timeline'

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
  /** Time since the reveal began: negative during a lead-in, equal to sceneTime without one. */
  reveal: number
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
const { display, body, label: mono } = theme.fonts
const stagger = theme.motion.staggerMs / 1000

// One tilted square per scene, partly off-frame in a corner that rotates with the scene. Its colour is the previous
// scene's background, never this scene's background or accent. It slides in with a little overshoot and then holds,
// so the outro's last frames match. Tall and wide frames have free bands beside the centred content; a square one
// does not, so there the card shows less of itself.
function drawBackground(ctx: Ctx, i: number, sceneTime: number, w: number, h: number) {
  const unit = Math.min(w, h) / 1080
  ctx.fillStyle = pairFor(i).bg
  ctx.fillRect(0, 0, w, h)
  const size = 420 * unit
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
    [0, pairFor(i + 3).bg],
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
    const sceneTime = t - s.start
    const isLast = i === scenes.length - 1
    ctx.save()
    drawBackground(ctx, i, sceneTime, w, h)
    ctx.restore()
    ctx.save()
    // The next colour grows from the bottom edge, ease-in, so it is still small while this scene's text fades.
    const wipe = clamp((sceneTime - s.duration + wipeTime) / wipeTime) ** 2
    if (wipe > 0 && !isLast) {
      ctx.beginPath()
      ctx.arc(w / 2, h, wipe * Math.hypot(w / 2, h), 0, Math.PI * 2)
      ctx.clip()
      drawBackground(ctx, i + 1, sceneTime - s.duration, w, h)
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
      reveal: sceneTime - s.leadIn,
      fadeOut: isLast ? 1 : clamp((s.duration - sceneTime) / 0.3),
    }
    drawProgress(ctx, scenes, i, t, frame)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    renderScene(s.kind, ctx, s, frame)
    ctx.globalAlpha = 1
  }
}

/** A thin bar per scene along the top edge, outside the safe area: past scenes full, the current one filling. */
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
    ctx.fillRect(x, 40 * unit, barW, 6 * unit)
    const filled = i < current ? 1 : i === current ? clamp((t - sc.start) / sc.duration) : 0
    ctx.globalAlpha = 1
    if (filled > 0) ctx.fillRect(x, 40 * unit, barW * filled, 6 * unit)
  })
}

/** A line of text, small and in the body face unless `font` says otherwise, rising into place as the scene starts. */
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

/** The scene's title as an uppercase, widely tracked DM Mono label, rising in with the scene. */
function drawLabel(ctx: Ctx, frame: Frame, text: string, y: number) {
  const size = 36 * frame.unit
  ctx.letterSpacing = `${size * 0.16}px`
  drawTitle(ctx, frame, text.toUpperCase(), y, `500 ${size}px ${mono}`)
  ctx.letterSpacing = '0px'
}

/** The lead-in line, centred where the reveal's main content will land; it lifts away in the reveal's first 0.3 s. */
function drawLead(ctx: Ctx, frame: Frame, lead: string, y: number) {
  const { pair, w, unit, safeW, sceneTime, reveal, fadeOut } = frame
  if (reveal >= 0.3) return
  let size = 64 * unit
  ctx.font = `700 ${size}px ${display}`
  let lines = wrapText(ctx, lead, safeW)
  while (lines.length > 3 && size > 36 * unit) {
    size *= 0.9
    ctx.font = `700 ${size}px ${display}`
    lines = wrapText(ctx, lead, safeW)
  }
  const away = ease(reveal / 0.3)
  ctx.globalAlpha = ease(sceneTime / 0.5) * (1 - away) * fadeOut
  ctx.fillStyle = pair.text
  const top = y - ((lines.length - 1) * size * 1.15) / 2 - away * 40 * unit
  lines.forEach((l, i) => ctx.fillText(l, w / 2, top + i * size * 1.15, safeW))
}

type Blocks = NonNullable<StatSlide['blocks']>
type ChartLayout = { pitch: number; rows: number; heights: number[]; labels: boolean; h: number }

// Ink-ward tint for chart squares that are not the highlight, on any background.
const chartTint = 'rgba(27,16,48,0.2)'
// Counts of only 0 and 1 (a streak, or one order a month) read as days lit or not, in a single row.
const isPresence = (blocks: Blocks) => blocks.every((b) => b.count <= 1)

/**
 * Square size and column heights for a block chart within maxH. Columns hold at most 8 squares, fewer where height
 * is short, so squares stay big enough to carry their labels.
 */
function layoutChart({ unit, safeW }: Frame, blocks: Blocks, maxH: number): ChartLayout {
  const peak = Math.max(...blocks.map((b) => b.count))
  const maxRows = Math.min(8, Math.max(3, Math.floor(maxH / (44 * unit)) - 1))
  const scale = Math.min(1, maxRows / peak)
  const heights = blocks.map((b) =>
    isPresence(blocks) ? 1 : b.count > 0 ? Math.max(1, Math.round(b.count * scale)) : 0,
  )
  const rows = Math.max(1, ...heights)
  const pitch = Math.min(64 * unit, (safeW * 0.9) / blocks.length, maxH / (rows + 1))
  // Labels only where they stay legible; a long streak's row of days goes without.
  const labels = pitch >= 40 * unit
  return { pitch, rows, heights, labels, h: (rows + (labels ? 1 : 0)) * pitch }
}

function drawChart(ctx: Ctx, frame: Frame, blocks: Blocks, layout: ChartLayout, cy: number) {
  const { pair, w, unit, reveal, fadeOut } = frame
  if (reveal <= 0) return
  const { pitch, rows, heights, labels, h } = layout
  const side = pitch * 0.82
  const left = w / 2 - (blocks.length * pitch) / 2 + (pitch - side) / 2
  const floor = cy - h / 2 + rows * pitch - (pitch - side) / 2
  const peak = Math.max(...blocks.map((b) => b.count))
  const shown = ease(reveal / 0.3) * fadeOut
  const square = (x: number, row: number, fill: string, alpha: number) => {
    ctx.globalAlpha = alpha
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, floor - (row + 1) * pitch + (pitch - side), side, side, side * 0.2)
    ctx.fill()
  }
  let lit = 0
  blocks.forEach((b, i) => {
    const x = left + i * pitch
    if (isPresence(blocks)) {
      square(x, 0, chartTint, shown)
      const p = b.count > 0 ? clamp((reveal - 0.5 - lit++ * stagger) / 0.2) : 0
      if (p > 0) square(x, 0, pair.accent, ease(p) * fadeOut)
    } else {
      const grown = Math.ceil((heights[i] ?? 0) * ease((reveal - 0.5 - i * stagger) / 0.4))
      for (let row = 0; row < grown; row++)
        square(x, row, b.count === peak ? pair.text : chartTint, shown)
    }
    if (labels) {
      ctx.globalAlpha = shown
      ctx.fillStyle = pair.text
      ctx.font = `500 ${Math.min(30 * unit, pitch * 0.6)}px ${mono}`
      ctx.fillText(b.label, x + side / 2, floor + pitch / 2 + (pitch - side) / 2)
    }
  })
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
  { pair, w: frameW, unit, reveal, fadeOut }: Frame,
  { size, lines, w, h }: CardLayout,
  y: number,
  tilt: number,
) {
  const p = clamp((reveal - 0.1) / 0.6)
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

function drawIntro(ctx: Ctx, s: Intro, frame: Frame) {
  const { h, unit, safeH } = frame
  const [titleH, gap] = [110 * unit, 48 * unit]
  const card = fitCard(ctx, frame, s.value, 220, safeH - titleH - gap, degrees(3))
  const [titleY, cardY] = stack(h / 2, gap, [titleH, card.boxH]) as [number, number]
  drawTitle(ctx, frame, s.title, titleY, `700 ${titleH}px ${display}`)
  drawCard(ctx, frame, card, cardY, degrees(3))
}

// Static from 1 s on, so the last frame works as the share image.
function drawOutro(ctx: Ctx, s: Outro, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, sceneTime } = frame
  const [headingH, titleH, pillH, rowGap, gap] = [
    88 * unit,
    36 * unit,
    64 * unit,
    16 * unit,
    40 * unit,
  ]

  ctx.font = `700 ${32 * unit}px ${body}`
  const pad = 56 * unit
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
    s.stat ? titleH : 0,
    card?.boxH ?? 0,
    topsH,
    pillH,
  ]) as [number, number, number, number, number]

  drawTitle(ctx, frame, s.title, headingY, `700 ${headingH}px ${display}`)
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

// A big number fills the frame; a fun fact is a smaller card under its own pill, tilted the other way, over its
// block chart if it has one. With a lead line, the label and the lead show alone until the reveal.
function drawStat(ctx: Ctx, s: StatSlide, frame: Frame) {
  const { pair, w, h, unit, safeW, safeH, reveal, fadeOut } = frame
  const [labelH, detailH, badgeH, gap] = [36 * unit, 40 * unit, 64 * unit, 44 * unit]
  const tilt = degrees(s.fact ? 4 : -3)
  const fixed = labelH + (s.detail ? detailH + gap : 0) + (s.fact ? badgeH + gap : 0) + gap
  const blocks = s.blocks?.length ? s.blocks : undefined
  const chart =
    blocks && layoutChart(frame, blocks, Math.min(9 * 64 * unit, (safeH - fixed) * 0.45))
  const chartH = chart ? chart.h + gap : 0
  // Room left clear above and below the composition, so its first and last lines miss the corner cards.
  const cornerRoom = 2 * 80 * unit
  const card = fitCard(
    ctx,
    frame,
    formatStat(s),
    s.fact ? 150 : 360,
    safeH - fixed - chartH - cornerRoom,
    tilt,
  )
  const [badgeY, labelY, cardY, chartY, detailY] = stack(h / 2, gap, [
    s.fact ? badgeH : 0,
    labelH,
    card.boxH,
    chart?.h ?? 0,
    s.detail ? detailH : 0,
  ]) as [number, number, number, number, number]

  drawLabel(ctx, frame, s.title, labelY)
  if (s.lead) drawLead(ctx, frame, s.lead, cardY)
  if (reveal <= 0) return
  if (s.fact) {
    ctx.globalAlpha = ease(reveal / 0.4) * fadeOut
    drawPill(ctx, unit, 'Fun fact', w / 2, badgeY, pair.text, pair.bg)
  }
  // Fit the final value, not the counting one, so the card doesn't change size while counting.
  const counting =
    card.lines.length === 1 ? [formatStat(s, ease((reveal - 0.3) / 1.2))] : card.lines
  drawCard(ctx, frame, { ...card, lines: counting }, cardY, tilt)
  if (blocks && chart) drawChart(ctx, frame, blocks, chart, chartY)
  if (s.detail) {
    ctx.globalAlpha = ease((reveal - 0.9) / 0.4) * fadeOut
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
  const { pair, w, h, unit, safeW, safeH, reveal, fadeOut } = frame
  const [labelH, gap] = [36 * unit, 44 * unit]
  const pitch = Math.min(128 * unit, (safeH - labelH - gap) / s.items.length)
  const pillH = pitch * 0.8
  const listH = s.items.length * pitch - (pitch - pillH)
  const [labelY, listY] = stack(h / 2, gap, [labelH, listH]) as [number, number]
  drawLabel(ctx, frame, s.title, labelY)
  if (s.lead) drawLead(ctx, frame, s.lead, listY)

  // Leaves room for the settle's overshoot past full width.
  const pillW = Math.min(safeW / 1.03, 960 * unit)
  const pad = pillH * 0.45
  const size = Math.min(42 * unit, pillH * 0.42)
  s.items.forEach(({ label, count }, i) => {
    const p = clamp((reveal - 0.35 - i * stagger) / 0.5)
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
