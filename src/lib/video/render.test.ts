import { assert, expect, test } from 'vitest'

import { blueskySlides } from '@/lib/vendors/bluesky'

import { formats } from './formats'
import {
  type Ctx,
  cornerCardSize,
  createRenderer,
  footerLift,
  lineHalfHeight,
  progressBarHeight,
} from './render'
import { pairFor, theme } from './theme'
import { buildScenes, cardTimes, type Scenes, totalDuration } from './timeline'

function defined<T>(x: T | null | undefined): T {
  assert(x != null)
  return x
}

// The fake contexts below measure every character as this fraction of the font size.
const charWidth = 0.6

function recordingCtx() {
  const calls: unknown[][] = []
  let props: Record<string, unknown> = { font: '10px sans-serif', globalAlpha: 1 }
  const saved: (typeof props)[] = []
  const alphas: number[] = []
  const drawn: {
    text: string
    x: number
    y: number
    font: string
    fill: string
    alpha: number
    align: string
    baseline: string
  }[] = []
  let measured = 0
  const ctx = new Proxy(
    {},
    {
      get: (_, key: string) =>
        key in props
          ? props[key]
          : (...args: unknown[]) => {
              calls.push([key, ...args])
              if (key === 'save') saved.push({ ...props })
              if (key === 'restore') props = saved.pop() ?? props
              if (key === 'fillText') {
                alphas.push(Number(props.globalAlpha))
                drawn.push({
                  text: String(args[0]),
                  x: Number(args[1]),
                  y: Number(args[2]),
                  font: String(props.font),
                  fill: String(props.fillStyle),
                  alpha: Number(props.globalAlpha),
                  align: String(props.textAlign),
                  baseline: String(props.textBaseline),
                })
              }
              const size = parseFloat(String(props.font).match(/([0-9.]+)px/)?.[1] ?? '10')
              const spacing = parseFloat(String(props.letterSpacing ?? '0')) || 0
              if (key === 'measureText') {
                measured += String(args[0]).length
                return { width: String(args[0]).length * (size * charWidth + spacing) }
              }
            },
      set: (_, key: string, value: unknown) => {
        props[key] = value
        calls.push([key, value])
        return true
      },
    },
  )
  const texts = () => calls.filter((c) => c[0] === 'fillText').map((c) => c[1])
  return { ctx: ctx as Ctx, calls, texts, alphas, drawn, measured: () => measured }
}

const site = 'openwrapped.com'
const sitePill = 'openwrapped.com pill'
const notFooter = (text: unknown) => text !== site && text !== sitePill

const scenes = buildScenes('Netflix', 2026, [
  { kind: 'stat', title: 'Hours watched', value: 110, detail: '3 viewing sessions' },
  {
    kind: 'ranking',
    title: 'Top shows',
    unit: 'sessions',
    items: [
      { label: 'Stranger Things', count: 2 },
      { label: 'The Bear', count: 1 },
    ],
  },
])
const render = createRenderer(scenes, formats[0])
const into = (sc: Scenes, i: number, sceneTime: number) => defined(sc[i]).start + sceneTime
const textAt = (t: number) => {
  const { ctx, texts } = recordingCtx()
  render(ctx, t)
  return texts()
}

test('a stat scene draws its title, counted-up value and detail', () => {
  expect(textAt(into(scenes, 1, 2))).toEqual(['HOURS WATCHED', '110', '3 viewing sessions', site])
})

test('a stat scene shows a partly counted value mid-count', () => {
  const value = Number(textAt(into(scenes, 1, 0.9))[1])
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThan(110)
})

const fiveShows = buildScenes('Netflix', 2026, [
  {
    kind: 'ranking',
    title: 'Top shows',
    unit: 'sessions',
    items: [
      { label: 'Stranger Things', count: 14 },
      { label: 'The Bear', count: 9 },
      { label: 'Wednesday', count: 7 },
      { label: 'Dark', count: 4 },
      { label: 'Squid Game', count: 2 },
    ],
  },
])

test('the title rises into place, centred', () => {
  const titleAt = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(scenes, formats[0])(ctx, into(scenes, 1, sceneTime))
    return calls.find((c) => c[0] === 'fillText' && c[1] === 'HOURS WATCHED')
  }
  expect(titleAt(0.1)?.[2]).toBe(formats[0].w / 2)
  expect(Number(titleAt(0.1)?.[3])).toBeGreaterThan(Number(titleAt(1)?.[3]))
  expect(titleAt(1)?.[3]).toBe(titleAt(2)?.[3])
})

const pink = '#F0658A'
const lavender = '#7C5CFA'
const butter = '#FFD84D'
const mint = '#6FF2B0'

const backgroundAt = (draw: (ctx: Ctx, t: number) => void, t: number) => {
  const { ctx, calls } = recordingCtx()
  draw(ctx, t)
  return calls.find((c) => c[0] === 'fillStyle')?.[1]
}

test('scene backgrounds rotate pink, lavender, butter, mint from the intro on', () => {
  const stat = { kind: 'stat', title: 'Rides', value: 1 } as const
  const many = buildScenes('Lyft', 2026, [stat, stat, stat, stat, stat])
  const draw = createRenderer(many, formats[0])
  expect(many.map((s) => backgroundAt(draw, s.start + 1.5))).toEqual([
    pink,
    lavender,
    butter,
    mint,
    pink,
    lavender,
    butter,
  ])
})

test("the next scene's colour wipes in during the last 0.3 s of a scene", () => {
  const fillsAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    render(ctx, t)
    return calls.filter((c) => c[0] === 'fillStyle').map((c) => c[1])
  }
  const end = scenes[0].duration
  expect(fillsAt(end / 2)).not.toContain(lavender)
  expect(fillsAt(end - 0.4)).not.toContain(lavender)
  expect(fillsAt(end - 0.15)).toContain(lavender)
  expect(fillsAt(into(scenes, 1, 1.5))[0]).toBe(lavender)
})

test.each(formats)(
  'draws the same calls for the same t in $name, whatever was drawn before',
  (format) => {
    for (const video of [scenes, statScenes, counted]) {
      const draw = createRenderer(video, format)
      const { duration } = video[0]
      const last = video.length - 1
      const times = [0.6, duration - 0.1, duration + 0.1, into(video, last, duration - 0.2)]
      for (const s of video) times.push(s.start + s.leadIn / 2, s.start + s.leadIn + 0.7)
      for (const t of times) {
        const a = recordingCtx()
        const b = recordingCtx()
        const fresh = recordingCtx()
        draw(a.ctx, t)
        draw(recordingCtx().ctx, t + 1.7)
        draw(b.ctx, t)
        createRenderer(video, format)(fresh.ctx, t)
        expect(a.calls.length).toBeGreaterThan(0)
        expect(a.calls, `at ${t.toFixed(2)} s`).toEqual(b.calls)
        expect(b.calls, `at ${t.toFixed(2)} s`).toEqual(fresh.calls)
      }
    }
  },
)

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number]
const times = ([a, b, c, d, e, f]: Matrix, [p, q, r, s, t, u]: Matrix): Matrix => [
  a * p + c * q,
  b * p + d * q,
  a * r + c * s,
  b * r + d * s,
  a * t + c * u + e,
  b * t + d * u + f,
]

type Shape = { what: string; points: [number, number][]; fill: string }

function placed(calls: unknown[][]) {
  let m: Matrix = [1, 0, 0, 1, 0, 0]
  let align = 'start'
  let size = 10
  let spacing = 0
  let fill = ''
  const stack: [Matrix, string, number, number, string][] = []
  const shapes: Shape[] = []
  const at = (x: number, y: number): [number, number] => [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5],
  ]
  for (const [name, ...args] of calls) {
    const [p, q, r, s] = args.map(Number) as [number, number, number, number]
    if (name === 'save') stack.push([m, align, size, spacing, fill])
    if (name === 'restore')
      [m, align, size, spacing, fill] = stack.pop() ?? [m, align, size, spacing, fill]
    if (name === 'fillStyle') fill = String(args[0])
    if (name === 'translate') m = times(m, [1, 0, 0, 1, p, q])
    if (name === 'scale') m = times(m, [p, 0, 0, q, 0, 0])
    if (name === 'rotate') m = times(m, [Math.cos(p), Math.sin(p), -Math.sin(p), Math.cos(p), 0, 0])
    if (name === 'textAlign') align = String(args[0])
    if (name === 'letterSpacing') spacing = parseFloat(String(args[0])) || 0
    if (name === 'font') size = parseFloat(String(args[0]).match(/([0-9.]+)px/)?.[1] ?? '10')
    if (name === 'roundRect')
      shapes.push({
        what: isCornerCard([name, ...args]) ? 'corner' : 'card',
        points: [at(p, q), at(p + r, q), at(p + r, q + s), at(p, q + s)],
        fill,
      })
    if (name === 'fillText') {
      const width = Math.min(
        String(args[0]).length * (size * charWidth + spacing),
        Number(args[3] ?? Infinity),
      )
      const x0 = align === 'center' ? q - width / 2 : align === 'right' ? q - width : q
      const [top, bottom] = [r - size * lineHalfHeight, r + size * lineHalfHeight]
      const pill = shapes.at(-1)
      if (args[0] === site && pill?.what === 'card') pill.what = sitePill
      shapes.push({
        what: String(args[0]),
        points: [at(x0, top), at(x0 + width, top), at(x0 + width, bottom), at(x0, bottom)],
        fill,
      })
    }
  }
  return shapes
}

const bounds = (points: [number, number][]) => ({
  left: Math.min(...points.map(([x]) => x)),
  right: Math.max(...points.map(([x]) => x)),
  top: Math.min(...points.map(([, y]) => y)),
  bottom: Math.max(...points.map(([, y]) => y)),
})

const isCornerCard = (c: unknown[]) =>
  c[0] === 'roundRect' && c[3] === cornerCardSize && c[4] === cornerCardSize
const isProgress = (c: unknown[]) => c[0] === 'fillRect' && c[4] === progressBarHeight

const isFooter = ({ w, h }: { w: number; h: number }, { what, points }: Shape) => {
  const { top, bottom } = bounds(points)
  const footerMiddle = h - footerLift * (Math.min(w, h) / 1080)
  return !notFooter(what) && Math.abs((top + bottom) / 2 - footerMiddle) < 0.5
}

const outside = ({ w, h }: { w: number; h: number }, calls: unknown[][]) =>
  placed(calls)
    .filter((shape) => shape.what !== 'corner' && !isFooter({ w, h }, shape))
    .filter(({ points }) =>
      points.some(
        ([x, y]) =>
          x < w * 0.1 - 0.5 || x > w * 0.9 + 0.5 || y < h * 0.1 - 0.5 || y > h * 0.9 + 0.5,
      ),
    )
    .map(({ what }) => what)

const statScenes = buildScenes('Netflix', 2026, [
  {
    kind: 'stat',
    title: 'Spent on food',
    value: 12345.67,
    format: { style: 'currency', currency: 'USD' as never },
    detail: 'Item prices, before fees, tax and tip',
  },
  {
    kind: 'stat',
    title: 'Busiest day',
    value: 'Wednesday, September 30',
    detail: '12 orders',
    lead: 'Which day had the most orders of all, by a long way, all year?',
    blocks: [3, 9, 12, 4, 2, 7, 1].map((count, i) => ({ label: defined('MTWTFSS'[i]), count })),
    funFact: true,
  },
  {
    kind: 'stat',
    title: 'Busiest month',
    value: 'March',
    lead: 'When did you order the most?',
    blocks: [5, 2, 40, 9, 0, 1, 3, 3, 8, 12, 20, 6].map((count, i) => ({
      label: defined('JFMAMJJASOND'[i]),
      count,
    })),
    funFact: true,
  },
  {
    kind: 'stat',
    title: 'Longest streak',
    value: '31 days',
    detail: 'of orders in a row',
    blocks: Array.from({ length: 35 }, (_, i) => ({
      label: String((i % 30) + 1),
      count: i >= 2 && i < 33 ? 1 : 0,
    })),
    funFact: true,
  },
  { kind: 'stat', title: 'Favorite device', value: 'Living Room Streaming Stick 4K Max Edition' },
  {
    kind: 'stat',
    title: 'Late-night sessions',
    value: 7,
    detail: 'Started between midnight and 4am',
  },
])

test.each(formats)(
  'in $name every stat scene keeps its text and cards inside the safe area',
  (format) => {
    const draw = createRenderer(statScenes, format)
    for (const s of statScenes.slice(1, -1))
      for (let t = s.start; t < s.start + s.duration; t += 0.1) {
        const { ctx, calls } = recordingCtx()
        draw(ctx, t)
        expect(outside(format, calls), `${s.title} at ${t.toFixed(1)} s`).toEqual([])
      }
  },
)

function card(calls: unknown[][], fill: string) {
  let style: unknown
  let angle = 0
  let scale = 1
  const i = calls.findIndex((c) => {
    if (c[0] === 'fillStyle') style = c[1]
    if (c[0] === 'rotate') angle = Number(c[1])
    if (c[0] === 'scale') scale = Number(c[1])
    return c[0] === 'roundRect' && style === fill
  })
  const rect = calls[i]
  const end = calls.findIndex((c, j) => j > i && c[0] === 'restore')
  return {
    found: i >= 0,
    degrees: (angle * 180) / Math.PI,
    scale,
    height: Number(rect?.[4]),
    texts: calls
      .slice(i, end)
      .filter((c) => c[0] === 'fillText')
      .map((c) => c[1]),
  }
}

test('a big number sits on a tilted accent card in ink', () => {
  const { ctx, calls } = recordingCtx()
  render(ctx, into(scenes, 1, 2))
  const key = card(calls, pairFor(1).accent)
  expect(key.found).toBe(true)
  expect(key.texts).toEqual(['110'])
  expect(Math.abs(key.degrees)).toBeGreaterThan(0)
  expect(key.degrees).toBeGreaterThanOrEqual(-3)
  expect(key.degrees).toBeLessThanOrEqual(4)
})

test('the key card pops in from 0.8, past full size, and settles at 1', () => {
  const scaleAt = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    render(ctx, into(scenes, 1, sceneTime))
    return card(calls, pairFor(1).accent).scale
  }
  const samples = Array.from({ length: 60 }, (_, i) => scaleAt(i * 0.025))
  const visible = samples.filter((k) => k > 0)
  expect(Math.min(...visible)).toBeCloseTo(0.8, 1)
  expect(Math.max(...samples)).toBeCloseTo(1.05, 2)
  expect(scaleAt(1.5)).toBe(1)
})

test('a fun fact gets a "Fun fact" pill and a smaller card than a big number', () => {
  const value = { kind: 'stat', title: 'Busiest day', value: 12 } as const
  const both = buildScenes('Lyft', 2026, [value, { ...value, funFact: true }])
  const draw = createRenderer(both, formats[0])
  const at = (t: number) => {
    const { ctx, calls, texts } = recordingCtx()
    draw(ctx, t)
    return { calls, texts: texts() }
  }
  const big = at(into(both, 1, 2))
  const fact = at(into(both, 2, 2))
  expect(big.texts).not.toContain('Fun fact')
  expect(fact.texts).toEqual(expect.arrayContaining(['Fun fact', 'BUSIEST DAY']))
  expect(card(fact.calls, pairFor(2).accent).height).toBeLessThan(
    card(big.calls, pairFor(1).accent).height * 0.8,
  )
})

test('a top list draws its title, then a pill per item with rank, label and count', () => {
  const { ctx, texts } = recordingCtx()
  createRenderer(scenes, defined(formats[1]))(ctx, into(scenes, 2, 2))
  expect(texts()).toEqual([
    'TOP SHOWS',
    '1',
    'Stranger Things',
    '2 sessions',
    '2',
    'The Bear',
    '1 sessions',
    site,
  ])
})

const sceneCards = (calls: unknown[][]) => placed(calls).filter(({ what }) => what === 'card')
const pillFills = (calls: unknown[][]) => sceneCards(calls).map(({ fill }) => fill)

test('the first pill is the accent and the rest share one quieter tint', () => {
  const { ctx, calls } = recordingCtx()
  createRenderer(fiveShows, formats[0])(ctx, into(fiveShows, 1, 2))
  const [first, ...rest] = pillFills(calls)
  expect(first).toBe(pairFor(1).accent)
  expect(rest).toHaveLength(4)
  expect(new Set(rest).size).toBe(1)
  expect(rest[0]).not.toBe(pairFor(1).accent)
})

test('pills appear one after another, 80 ms apart', () => {
  const ranks = ['1', '2', '3', '4', '5']
  const draw = createRenderer(fiveShows, formats[0])
  const firstSeen = ranks.map((rank) => {
    for (let ms = 0; ms < 1500; ms += 2) {
      const { ctx, texts } = recordingCtx()
      draw(ctx, into(fiveShows, 1, ms / 1000))
      if (texts().includes(rank)) return ms
    }
    return NaN
  })
  const gaps = firstSeen.slice(1).map((ms, i) => ms - defined(firstSeen[i]))
  for (const gap of gaps) expect(Math.abs(gap - 80)).toBeLessThanOrEqual(4)
})

const longList = buildScenes('DoorDash', 2026, [
  {
    kind: 'ranking',
    title: 'Top restaurants near the office and home',
    unit: 'orders',
    items: Array.from({ length: 5 }, (_, i) => ({
      label: `Golden Wok Express and Noodle House Number ${i + 1} on the Corner`,
      count: 1200 - i,
    })),
  },
])

test.each(formats)('in $name a five-item top list stays inside the safe area', (format) => {
  const draw = createRenderer(longList, format)
  const { start, duration } = defined(longList[1])
  for (let t = start; t < start + duration; t += 0.05) {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    expect(outside(format, calls), `at ${t.toFixed(2)} s`).toEqual([])
  }
})

test('a label too long for its pill is cut short with an ellipsis', () => {
  const { ctx, texts } = recordingCtx()
  createRenderer(longList, defined(formats[1]))(ctx, into(longList, 1, 2))
  const labels = texts().filter((x) => String(x).startsWith('Golden Wok'))
  expect(labels).toHaveLength(5)
  for (const label of labels) expect(String(label)).toMatch(/\u2026$/)
})

const share = buildScenes('DoorDash', 2026, [
  { kind: 'stat', title: 'Busiest month', value: 'March', funFact: true },
  { kind: 'stat', title: 'Orders placed', value: 128, detail: '342 items' },
  {
    kind: 'ranking',
    title: 'Top restaurants',
    unit: 'orders',
    items: ['Taqueria Uno', 'Golden Wok', 'Pizza Palace', 'Sushi Go'].map((label, i) => ({
      label,
      count: 9 - i,
    })),
  },
])
const end = totalDuration(share)

test('the intro shows the year above the vendor name on a tilted card', () => {
  const { ctx, calls, texts } = recordingCtx()
  createRenderer(share, formats[0])(ctx, 2)
  expect(texts()).toEqual(['Your 2026', 'DoorDash', site])
  expect(card(calls, pairFor(0).accent).texts).toEqual(['DoorDash'])
  expect(card(calls, pairFor(0).accent).degrees).not.toBe(0)
})

test.each(formats)(
  'in $name every card but the end card carries openwrapped.com in a pill along the bottom',
  (format) => {
    const draw = createRenderer(share, format)
    const times = cardTimes(share)
    times.forEach(({ t }, i) => {
      const { ctx, calls, drawn } = recordingCtx()
      draw(ctx, t)
      const footers = drawn.filter((d) => d.text === site)
      expect(footers, `card ${i}`).toHaveLength(1)
      if (i === times.length - 1) return
      expect(defined(footers[0]), `card ${i}`).toMatchObject({
        x: format.w / 2,
        font: `700 32px ${theme.fonts.body}`,
        fill: pairFor(i).bg,
        alpha: 1,
        align: 'center',
        baseline: 'middle',
      })
      const shapes = placed(calls)
      const pill = defined(shapes.find(({ what }) => what === sitePill))
      const text = bounds(defined(shapes.find(({ what }) => what === site)).points)
      const box = bounds(pill.points)
      expect(pill.fill, `card ${i}`).toBe(pairFor(i).text)
      expect(box.left + box.right, `card ${i}`).toBeCloseTo(format.w, 6)
      expect(box.top, `card ${i}`).toBeGreaterThan(format.h * 0.9)
      expect(box.bottom, `card ${i}`).toBeLessThan(format.h)
      expect(text.left, `card ${i}`).toBeGreaterThan(box.left)
      expect(text.right, `card ${i}`).toBeLessThan(box.right)
      expect(text.top, `card ${i}`).toBeGreaterThan(box.top)
      expect(text.bottom, `card ${i}`).toBeLessThan(box.bottom)
    })
  },
)

test.each(formats)(
  "in $name the footer pill takes the next scene's colours once the wipe passes its middle",
  (format) => {
    const [before, after] = [pairFor(0), pairFor(1)].map((p) => ({ pill: p.text, text: p.bg }))
    const sceneEnd = scenes[0].duration
    let wipedShortOfPill = 0
    let wipedPastPill = 0
    for (let t = sceneEnd - 0.4; t < sceneEnd; t += 0.01) {
      const { ctx, calls } = recordingCtx()
      createRenderer(scenes, format)(ctx, t)
      const shapes = placed(calls)
      const pill = defined(shapes.find(({ what }) => what === sitePill))
      const { top, bottom } = bounds(pill.points)
      const pillMiddle = format.h - (top + bottom) / 2
      const wipeRadius = Number(calls.find((c) => c[0] === 'arc')?.[3] ?? 0)
      if (wipeRadius > 0 && wipeRadius <= pillMiddle) wipedShortOfPill++
      if (wipeRadius > pillMiddle) wipedPastPill++
      const colours = { pill: pill.fill, text: shapes.find(({ what }) => what === site)?.fill }
      expect(colours, `at ${t.toFixed(2)} s`).toEqual(wipeRadius > pillMiddle ? after : before)
    }
    expect(wipedShortOfPill).toBeGreaterThan(0)
    expect(wipedPastPill).toBeGreaterThan(0)
  },
)

test('the outro shows the wrap, its headline stat, top 3 and where to get one', () => {
  const { ctx, texts } = recordingCtx()
  createRenderer(share, formats[0])(ctx, end)
  expect(texts()).toEqual([
    'DoorDash 2026',
    'ORDERS PLACED',
    '128',
    'Taqueria Uno',
    'Golden Wok',
    'Pizza Palace',
    'openwrapped.com',
  ])
})

test.each(formats)(
  'in $name the outro holds still for its last 0.5 s, as a share image',
  (format) => {
    const draw = createRenderer(share, format)
    const a = recordingCtx()
    const b = recordingCtx()
    draw(a.ctx, end - 0.5)
    draw(b.ctx, end - 0.01)
    const still = (calls: unknown[][]) => calls.filter((c) => !isProgress(c))
    expect(still(a.calls)).toEqual(still(b.calls))
  },
)

test.each(formats)('in $name every scene of the video stays inside the safe area', (format) => {
  const draw = createRenderer(share, format)
  for (let t = 0; t < end; t += 0.1) {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    expect(outside(format, calls), `at ${t.toFixed(1)} s`).toEqual([])
  }
})

const counted = buildScenes('DoorDash', 2026, [
  {
    kind: 'stat',
    title: 'Busiest month',
    value: 'March',
    lead: 'When did you order the most?',
    blocks: [1, 0, 4, 2, 0, 0, 0, 0, 0, 0, 0, 1].map((count, i) => ({
      label: defined('JFMAMJJASOND'[i]),
      count,
      ...(i === 2 && { highlight: true as const }),
    })),
    funFact: true,
  },
  {
    kind: 'stat',
    title: 'Longest streak',
    value: '3 days',
    blocks: [0, 0, 1, 1, 1, 0, 0].map((count, i) => ({ label: String(20 + i), count })),
    funFact: true,
  },
])
const month = defined(counted[1])

test('during the lead-in only the label and the lead line show', () => {
  const { ctx, texts, calls } = recordingCtx()
  createRenderer(counted, formats[0])(ctx, into(counted, 1, month.leadIn * 0.6))
  const [label, ...lead] = texts().filter(notFooter)
  expect(label).toBe('BUSIEST MONTH')
  expect(lead.join(' ')).toBe('When did you order the most?')
  expect(sceneCards(calls)).toEqual([])
})

function squares(calls: unknown[][]) {
  let style: unknown
  return calls.flatMap((c) => {
    if (c[0] === 'fillStyle') style = c[1]
    const isSquare = c[0] === 'roundRect' && c[3] === c[4] && !isCornerCard(c)
    return isSquare ? [{ fill: style, x: Number(c[1]), side: Number(c[3]) }] : []
  })
}

test('in the reveal the value pops and the month chart stacks a square per order', () => {
  const { ctx, texts, calls } = recordingCtx()
  createRenderer(counted, formats[0])(ctx, into(counted, 1, month.leadIn + 2))
  expect(texts()).toEqual(expect.arrayContaining(['BUSIEST MONTH', 'March', 'J', 'D']))
  expect(texts()).not.toContain('When did you order the most?')
  const chart = squares(calls)
  expect(chart).toHaveLength(1 + 4 + 2 + 1)
  const fills = [...new Map(chart.map((sq) => [sq.x, sq.fill])).values()]
  expect(fills[1]).toBe(pairFor(1).text)
  expect(new Set([fills[0], fills[2], fills[3]]).size).toBe(1)
  expect(fills[0]).not.toBe(pairFor(1).text)
})

test('a streak lights its days up one by one in the accent, between quiet days', () => {
  const streak = defined(counted[2])
  const litAt = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(counted, formats[0])(ctx, into(counted, 2, sceneTime))
    return squares(calls).filter((sq) => sq.fill === pairFor(2).accent).length
  }
  const lit = Array.from({ length: 40 }, (_, i) => litAt(i * 0.05))
  expect(Math.max(...lit)).toBe(3)
  expect(lit).toContain(1)
  expect(lit).toContain(2)
  expect(litAt(streak.duration - 0.5)).toBe(3)
  const { ctx, calls } = recordingCtx()
  createRenderer(counted, formats[0])(ctx, into(counted, 2, 2))
  expect(squares(calls).filter((sq) => sq.fill !== pairFor(2).accent)).toHaveLength(7)
})

test('progress is a thin bar per scene, past ones full and the current one filling', () => {
  const fillsAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(share, formats[0])(ctx, t)
    let alpha = 1
    return calls.flatMap((c) => {
      if (c[0] === 'globalAlpha') alpha = Number(c[1])
      return isProgress(c) ? [{ alpha, width: Number(c[3]) }] : []
    })
  }
  const current = defined(share[2])
  const bars = fillsAt(current.start + current.duration / 2)
  const tracks = bars.filter((b) => b.alpha < 1)
  const filled = bars.filter((b) => b.alpha === 1).map((b) => b.width)
  expect(tracks).toHaveLength(share.length)
  const full = defined(tracks[0]).width
  expect(filled.slice(0, 2)).toEqual([full, full])
  expect(filled[2]).toBeCloseTo(full / 2, 0)
  expect(filled).toHaveLength(3)
})

function cornerCard(calls: unknown[][]) {
  let style: unknown
  let angle = 0
  let at: unknown[] = []
  const fills: unknown[] = []
  let moved: unknown[] = []
  for (const c of calls) {
    if (c[0] === 'fillStyle') style = c[1]
    if (c[0] === 'rotate') angle = Number(c[1])
    if (c[0] === 'translate') moved = c.slice(1)
    if (isCornerCard(c)) {
      fills.push(style)
      if (!at.length) at = moved
    }
  }
  return { fills, degrees: (angle * 180) / Math.PI, at }
}

test('each scene has a tilted corner card in another colour, over a hard ink shadow', () => {
  const backgrounds = [pink, lavender, butter, mint]
  for (const [i, s] of share.entries()) {
    const { ctx, calls } = recordingCtx()
    createRenderer(share, formats[0])(ctx, s.start + s.leadIn + 1.5)
    const { fills } = cornerCard(
      calls.slice(
        0,
        calls.findIndex((c) => c[0] === 'fillText'),
      ),
    )
    expect(fills, s.title).toHaveLength(2)
    expect(fills[0]).toBe('#1B1030')
    expect(fills[1]).not.toBe(backgrounds[i % 4])
    expect(backgrounds).toContain(fills[1])
  }
})

test('the corner card slides in, then holds still, tilted no more than 8 degrees', () => {
  const at = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    render(ctx, into(scenes, 1, sceneTime))
    return cornerCard(
      calls.slice(
        0,
        calls.findIndex((c) => c[0] === 'fillText'),
      ),
    )
  }
  expect(at(0.1).at).not.toEqual(at(1).at)
  expect(at(1).at).toEqual(at(2).at)
  expect(Math.abs(at(1).degrees)).toBeGreaterThan(0)
  expect(Math.abs(at(1).degrees)).toBeLessThanOrEqual(8)
})

function overlaps(P: [number, number][], Q: [number, number][]) {
  for (const poly of [P, Q])
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = defined(poly[i])
      const [x1, y1] = defined(poly[(i + 1) % 4])
      const [nx, ny] = [y0 - y1, x1 - x0]
      const span = (pts: [number, number][]) => pts.map(([x, y]) => x * nx + y * ny)
      if (
        Math.max(...span(P)) <= Math.min(...span(Q)) ||
        Math.max(...span(Q)) <= Math.min(...span(P))
      )
        return false
    }
  return true
}

test.each(formats)('in $name the corner card never sits under scene text', (format) => {
  for (const video of [share, statScenes, longList, counted]) {
    const draw = createRenderer(video, format)
    for (let t = 0; t < totalDuration(video); t += 0.1) {
      const { ctx, calls } = recordingCtx()
      draw(ctx, t)
      const shapes = placed(calls)
      const corners = shapes.filter((x) => x.what === 'corner')
      for (const text of shapes.filter((x) => x.what !== 'corner' && x.what !== 'card')) {
        const hit = corners.some((c) => overlaps(c.points, text.points))
        expect(hit, `"${text.what}" at ${t.toFixed(1)} s`).toBe(false)
      }
    }
  }
})

test.each(formats)(
  'in $name a 60-day streak lights every day before the fade, in squares of 24 px or more',
  (format) => {
    const blocks = Array.from({ length: 64 }, (_, i) => ({
      label: String(i),
      count: i >= 2 && i < 62 ? 1 : 0,
    }))
    const long = buildScenes('Netflix', 2026, [
      {
        kind: 'stat',
        title: 'Longest streak',
        value: '60 days',
        blocks,
        funFact: true,
      },
    ])
    const scene = defined(long[1])
    const draw = createRenderer(long, format)
    const accent = pairFor(1).accent
    const { ctx, calls, texts } = recordingCtx()
    draw(ctx, scene.start + scene.duration - 0.31)
    let alpha = 1
    let style: unknown
    const lit = calls.filter((c) => {
      if (c[0] === 'globalAlpha') alpha = Number(c[1])
      if (c[0] === 'fillStyle') style = c[1]
      const isSquare = c[0] === 'roundRect' && c[3] === c[4] && !isCornerCard(c)
      return isSquare && style === accent && alpha >= 0.85
    })
    expect(lit).toHaveLength(60)
    for (const sq of squares(calls)) expect(Number(sq.side)).toBeGreaterThanOrEqual(24)
    expect(texts().filter((t) => /^\d+$/.test(String(t)))).toEqual([])
    expect(outside(format, calls)).toEqual([])
  },
)

test('a column chart highlights only the flagged column', () => {
  const week = (counts: number[], flag?: number) =>
    counts.map((count, i) => ({
      label: defined('MTWTFSS'[i]),
      count,
      ...(i === flag && { highlight: true as const }),
    }))
  const highlighted = (counts: number[], flag?: number) => {
    const sc = buildScenes('Lyft', 2026, [
      {
        kind: 'stat',
        title: 'Busiest day',
        value: 'Sunday',
        blocks: week(counts, flag),
        funFact: true,
      },
    ])
    const { ctx, calls } = recordingCtx()
    createRenderer(sc, formats[0])(ctx, into(sc, 1, 2.5))
    const xs = [...new Set(squares(calls).map((sq) => sq.x))].sort((a, b) => a - b)
    const lit = squares(calls).filter((sq) => sq.fill === pairFor(1).text)
    return [...new Set(lit.map((sq) => xs.indexOf(sq.x)))]
  }
  expect(highlighted([1, 3, 0, 0, 0, 0, 3], 6)).toEqual([2])
  expect(highlighted([1, 3, 0, 0, 0, 0, 3])).toEqual([])
})

const listed = buildScenes('Netflix', 2026, [
  {
    kind: 'ranking',
    title: 'Top shows',
    unit: 'sessions',
    lead: 'What did you keep coming back to?',
    items: [
      { label: 'Dark', count: 4 },
      { label: 'Ozark', count: 2 },
    ],
  },
])

test("during a top list's lead-in only its label and lead show, and pills come after it", () => {
  const list = defined(listed[1])
  const at = (sceneTime: number) => {
    const { ctx, calls, texts } = recordingCtx()
    createRenderer(listed, formats[0])(ctx, list.start + sceneTime)
    return { calls, texts: texts().filter(notFooter) }
  }
  const lead = at(list.leadIn * 0.6)
  expect(lead.texts[0]).toBe('TOP SHOWS')
  expect(lead.texts.slice(1).join(' ')).toBe('What did you keep coming back to?')
  expect(sceneCards(lead.calls)).toEqual([])
  const firstPill = [...Array(100).keys()]
    .map((i) => i * 0.03)
    .find((t) => at(t).texts.includes('1'))
  expect(firstPill).toBeGreaterThanOrEqual(list.leadIn)
})

const columns = (calls: unknown[][]) => {
  const byX = new Map<number, number>()
  for (const sq of squares(calls)) byX.set(sq.x, (byX.get(sq.x) ?? 0) + 1)
  return byX
}

test.each(formats)('in $name a month column never stacks more than 8 squares', (format) => {
  const month = defined(statScenes.find((s) => s.title === 'Busiest month'))
  const { ctx, calls } = recordingCtx()
  createRenderer(statScenes, format)(ctx, month.start + month.leadIn + 2.5)
  const heights = [...columns(calls).values()]
  expect(Math.max(...heights)).toBeLessThanOrEqual(8)
  expect(heights[2]).toBe(Math.max(...heights))
})

test('chart columns and streak days fill in 80 ms apart', () => {
  const firstSeen = (scene: number, count: (calls: unknown[][]) => number, n: number) => {
    const s = defined(counted[scene])
    const seen: number[] = []
    for (let ms = 0; ms < 2500 && seen.length < n; ms += 2) {
      const { ctx, calls } = recordingCtx()
      createRenderer(counted, formats[0])(ctx, s.start + s.leadIn + ms / 1000)
      while (seen.length < Math.min(n, count(calls))) seen.push(ms)
    }
    return seen.slice(1).map((ms, i) => ms - defined(seen[i]))
  }
  const columnGaps = firstSeen(1, (calls) => columns(calls).size, 4)
  const dayGaps = firstSeen(
    2,
    (calls) => squares(calls).filter((sq) => sq.fill === pairFor(2).accent).length,
    3,
  )
  const expected = [2 * 80, 80, 8 * 80, 80, 80]
  ;[...columnGaps, ...dayGaps].forEach((gap, k) => {
    expect(Math.abs(gap - defined(expected[k]))).toBeLessThanOrEqual(4)
  })
  expect([...columnGaps, ...dayGaps]).toHaveLength(5)
})

test('every text on the share image is fully opaque', () => {
  const { ctx, texts, alphas } = recordingCtx()
  createRenderer(share, formats[0])(ctx, end)
  expect(texts().length).toBeGreaterThan(0)
  expect(alphas).toEqual(texts().map(() => 1))
})

const textsWithSize = (calls: unknown[][]) => {
  let size = 10
  return calls.flatMap((c) => {
    if (c[0] === 'font') size = parseFloat(String(c[1]).match(/([0-9.]+)px/)?.[1] ?? '10')
    return c[0] === 'fillText' && notFooter(c[1])
      ? [{ text: String(c[1]), size, y: Number(c[3]) }]
      : []
  })
}

test.each(formats)(
  'in $name the lead line carries the screen: large, centred and without a lone last word',
  (format) => {
    const month = defined(counted[1])
    const { ctx, calls } = recordingCtx()
    createRenderer(counted, format)(ctx, month.start + month.leadIn * 0.6)
    const lines = textsWithSize(calls).slice(1)
    expect(lines.map((l) => l.text).join(' ')).toBe('When did you order the most?')
    for (const line of lines) expect(line.size).toBeGreaterThanOrEqual(112 * 0.92)
    const middle = (defined(lines[0]).y + defined(lines.at(-1)).y) / 2
    expect(Math.abs(middle - format.h / 2)).toBeLessThan(1)
    expect(defined(lines.at(-1)).text.split(' ').length).toBeGreaterThan(1)
  },
)

test.each(formats)("in $name a fun fact's value stays the scene's biggest text", (format) => {
  const day = defined(statScenes.find((s) => s.title === 'Busiest day'))
  const { ctx, calls } = recordingCtx()
  createRenderer(statScenes, format)(ctx, day.start + day.leadIn + 2.5)
  const all = textsWithSize(calls)
  const onCard = card(calls, pairFor(statScenes.indexOf(day)).accent).texts
  const value = all.filter((t) => onCard.includes(t.text))
  expect(value.length).toBeGreaterThan(0)
  for (const line of value) expect(line.size).toBeGreaterThanOrEqual(96)
  const others = all.filter((t) => !value.includes(t)).map((t) => t.size)
  expect(Math.max(...others)).toBeLessThan(Math.min(...value.map((t) => t.size)))
})

test('a portrait top list sets its pills larger than a square one', () => {
  const pillText = (format: (typeof formats)[number]) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(fiveShows, format)(ctx, into(fiveShows, 1, 2))
    return defined(textsWithSize(calls).find((t) => t.text === 'Wednesday')).size
  }
  expect(pillText(formats[0])).toBeGreaterThanOrEqual(46)
  expect(pillText(formats[0])).toBeGreaterThan(pillText(defined(formats[1])))
})

test("the wipe covers the outgoing scene's content, and the footer stays on top of it", () => {
  const { ctx, calls } = recordingCtx()
  render(ctx, scenes[0].duration - 0.15)
  const lastText = calls.map((c) => c[0] === 'fillText' && notFooter(c[1])).lastIndexOf(true)
  const wipe = calls.findIndex((c) => c[0] === 'fillStyle' && c[1] === lavender)
  const footer = calls.findIndex((c) => c[0] === 'fillText' && c[1] === site)
  const pill = calls
    .slice(0, footer)
    .map((c) => c[0] === 'roundRect')
    .lastIndexOf(true)
  expect(wipe).toBeGreaterThan(lastText)
  expect(pill).toBeGreaterThan(wipe)
  expect(footer).toBeGreaterThan(pill)
})

test('a huge label from a bad file is cut short quickly instead of stalling the frame', () => {
  const huge = buildScenes('DoorDash', 2026, [
    {
      kind: 'ranking',
      title: 'Top restaurants',
      unit: 'orders',
      items: [{ label: 'Golden Wok '.repeat(20000), count: 3 }],
    },
    { kind: 'stat', title: 'Favorite device', value: 'TV '.repeat(200000) },
  ])
  const started = performance.now()
  for (const s of huge.slice(1, -1)) {
    const { ctx, texts, measured } = recordingCtx()
    createRenderer(huge, formats[0])(ctx, s.start + s.leadIn + 2)
    expect(texts().length).toBeGreaterThan(0)
    expect(measured()).toBeLessThan(1_000_000)
  }
  expect(performance.now() - started).toBeLessThan(1000)
})

test('a value too long to fit still leaves the chart no negative sizes', () => {
  const crowded = buildScenes('Netflix', 2026, [
    {
      kind: 'stat',
      title: 'Busiest day',
      value: Array.from({ length: 40 }, (_, i) => `Word${i}`).join(' '),
      detail: 'a detail line',
      blocks: [3, 9, 12, 4, 2, 7, 1].map((count, i) => ({ label: defined('MTWTFSS'[i]), count })),
      funFact: true,
    },
  ])
  for (const format of formats) {
    const { ctx, calls } = recordingCtx()
    createRenderer(crowded, format)(ctx, into(crowded, 1, 2.5))
    for (const c of calls.filter((c) => c[0] === 'roundRect'))
      for (const n of c.slice(3).flat()) expect(Number(n)).toBeGreaterThanOrEqual(0)
  }
})

test.each(formats)(
  'in $name a one-item list keeps its lead line clear below the label',
  (format) => {
    const single = buildScenes('DoorDash', 2026, [
      {
        kind: 'ranking',
        title: 'Top restaurants',
        unit: 'orders',
        lead: 'Where did you order from most?',
        items: [{ label: 'Taqueria Uno', count: 9 }],
      },
    ])
    const list = defined(single[1])
    const { ctx, calls } = recordingCtx()
    createRenderer(single, format)(ctx, list.start + list.leadIn * 0.6)
    const [label, ...lead] = textsWithSize(calls)
    expect(defined(label).text).toBe('TOP RESTAURANTS')
    const labelBottom = defined(label).y + defined(label).size * lineHalfHeight
    const leadTop = defined(lead[0]).y - defined(lead[0]).size * lineHalfHeight
    expect(leadTop).toBeGreaterThan(labelBottom)
    expect(outside(format, calls)).toEqual([])
  },
)

test.each(formats)(
  'in $name stat, top list and end card labels draw in upper case Fredoka 700 at 56 units',
  (format) => {
    const draw = createRenderer(scenes, format)
    const labels = cardTimes(scenes).flatMap(({ t }) => {
      const { ctx, drawn } = recordingCtx()
      draw(ctx, t)
      return drawn.filter((d) => d.text === 'HOURS WATCHED' || d.text === 'TOP SHOWS')
    })
    const unit = Math.min(format.w, format.h) / 1080
    expect(labels.map((l) => l.text)).toEqual(['HOURS WATCHED', 'TOP SHOWS', 'HOURS WATCHED'])
    for (const l of labels) expect(l.font).toBe(`700 ${56 * unit}px ${theme.fonts.display}`)
  },
)

test.each(formats)(
  'in $name every label stays a full 44-unit gap clear of the badge, card, list and lead around it',
  (format) => {
    const unit = Math.min(format.w, format.h) / 1080
    for (const video of [share, statScenes, fiveShows, longList, counted, listed]) {
      const draw = createRenderer(video, format)
      const leadIns = video
        .filter((scene) => scene.leadIn > 0)
        .map((scene) => ({ scene, t: scene.start + scene.leadIn * 0.6 }))
      for (const { scene, t } of [...cardTimes(video), ...leadIns]) {
        if (scene.kind === 'intro') continue
        const title = scene.kind === 'outro' ? scene.stat?.title : scene.title
        if (!title) continue
        const label = title.toUpperCase()
        const { ctx, calls } = recordingCtx()
        draw(ctx, t)
        const shapes = placed(calls).filter(({ what }) => what !== 'corner')
        const box = bounds(defined(shapes.find(({ what }) => what === label)).points)
        for (const other of shapes.filter(({ what }) => what !== label)) {
          const o = bounds(other.points)
          const clear = Math.max(
            o.top - box.bottom,
            box.top - o.bottom,
            o.left - box.right,
            box.left - o.right,
          )
          expect(clear, `"${other.what}" by ${label} at ${t.toFixed(1)} s`).toBeGreaterThanOrEqual(
            44 * unit,
          )
        }
      }
    }
  },
)

test('a longer lead shrinks from 112 px until it fits in 3 lines', () => {
  const leads = buildScenes('DoorDash', 2026, [
    {
      kind: 'stat',
      title: 'Spent on food',
      value: 1234,
      lead: 'How much did all that food cost you this year?',
    },
  ])
  const scene = defined(leads[1])
  const { ctx, calls } = recordingCtx()
  createRenderer(leads, defined(formats[1]))(ctx, scene.start + scene.leadIn * 0.6)
  const lead = textsWithSize(calls).slice(1)
  expect(lead.length).toBeLessThanOrEqual(3)
  expect(defined(lead[0]).size).toBeLessThan(112)
  expect(defined(lead[0]).size).toBeGreaterThanOrEqual(64)
})

test('a lead too long for 3 lines stops shrinking at 64 px', () => {
  const leads = buildScenes('DoorDash', 2026, [
    {
      kind: 'stat',
      title: 'Spent on food',
      value: 1234,
      lead: 'So how much of your hard-earned money went on food this year, before the fees, the tax and the tip?',
    },
  ])
  const scene = defined(leads[1])
  const { ctx, calls } = recordingCtx()
  createRenderer(leads, defined(formats[1]))(ctx, scene.start + scene.leadIn * 0.6)
  for (const line of textsWithSize(calls).slice(1)) expect(line.size).toBe(64)
})

test.each(formats)('in $name every card frame shows its scene settled, with no wipe', (format) => {
  const restaurants = ['Taqueria Uno', 'Golden Wok', 'Pizza Palace', 'Sushi Go', 'Pho Ha']
  const cards = buildScenes('DoorDash', 2026, [
    {
      kind: 'stat',
      title: 'Orders placed',
      value: 128,
      detail: '342 items',
      lead: 'How many?',
      blocks: [1, 9, 4, 2, 7, 3, 5, 8, 6, 2, 1, 4].map((count, i) => ({ label: `${i}`, count })),
    },
    {
      kind: 'stat',
      title: 'Busiest day',
      value: 'Sunday',
      funFact: true,
      blocks: [3, 1, 1, 2, 1, 2, 5].map((count, i) => ({ label: `${i}`, count })),
    },
    {
      kind: 'ranking',
      title: 'Top restaurants',
      unit: 'orders',
      lead: 'Where from?',
      items: restaurants.map((label, i) => ({ label, count: 9 - i })),
    },
  ])
  const expected = [
    ['Your 2026', 'DoorDash', site],
    ['ORDERS PLACED', '128', '342 items', site],
    ['BUSIEST DAY', 'Fun fact', 'Sunday', site],
    ['TOP RESTAURANTS', ...restaurants, '9 orders', '5 orders', site],
    ['DoorDash 2026', 'ORDERS PLACED', '128', site],
  ]
  const draw = createRenderer(cards, format)
  const times = cardTimes(cards)
  expect(times).toHaveLength(expected.length)
  times.forEach(({ t }, i) => {
    const { ctx, calls, texts, alphas } = recordingCtx()
    draw(ctx, t)
    expect(texts(), `card ${i}`).toEqual(expect.arrayContaining(defined(expected[i])))
    expect(texts().join(' '), `card ${i}`).not.toMatch(/How many|Where from/)
    for (const a of alphas) expect(a, `card ${i}`).toBeCloseTo(1, 6)
    const fills = calls.filter((c) => c[0] === 'fillStyle').map((c) => c[1])
    if (i < times.length - 1) expect(fills, `card ${i}`).not.toContain(pairFor(i + 1).bg)
  })
})

test.each(formats)(
  "in $name a long profile name shrinks the end card's heading to fit",
  (format) => {
    const long = buildScenes('Netflix · Grandma and Grandpa', 2026, [
      { kind: 'stat', title: 'Hours watched', value: 12 },
    ])
    const { ctx, calls } = recordingCtx()
    createRenderer(long, format)(ctx, totalDuration(long))
    const heading = calls.findIndex(
      (c) => c[0] === 'fillText' && c[1] === 'Netflix · Grandma and Grandpa 2026',
    )
    const font = String(
      calls
        .slice(0, heading)
        .filter((c) => c[0] === 'font')
        .at(-1)?.[1],
    )
    const size = parseFloat(font.match(/([0-9.]+)px/)?.[1] ?? 'NaN')
    const floatError = 1
    expect('Netflix · Grandma and Grandpa 2026'.length * size * charWidth).toBeLessThan(
      format.w * 0.8 + floatError,
    )
  },
)

test('a short end card heading keeps its full size', () => {
  const { ctx, calls } = recordingCtx()
  createRenderer(scenes, formats[0])(ctx, totalDuration(scenes))
  const heading = calls.findIndex((c) => c[0] === 'fillText' && c[1] === 'Netflix 2026')
  expect(
    calls
      .slice(0, heading)
      .filter((c) => c[0] === 'font')
      .at(-1)?.[1],
  ).toMatch(/^700 88px /)
})

test.each(formats)(
  "in $name no card puts any other text or card in the footer pill's band",
  (format) => {
    for (const video of [share, statScenes, fiveShows, longList, counted, listed]) {
      const draw = createRenderer(video, format)
      cardTimes(video)
        .filter(({ scene }) => scene.kind !== 'outro')
        .forEach(({ scene, t }, i) => {
          const { ctx, calls } = recordingCtx()
          draw(ctx, t)
          const shapes = placed(calls)
          const pill = defined(shapes.find(({ what }) => what === sitePill))
          const bandTop = bounds(pill.points).top
          const intruders = shapes
            .filter(({ what }) => what !== 'corner' && notFooter(what))
            .filter(({ points }) => points.some(([, y]) => y > bandTop))
            .map(({ what }) => what)
          expect(intruders, `${scene.kind} card ${i}`).toEqual([])
        })
    }
  },
)

test.each(formats)(
  'in $name a long detail, such as a story title, wraps onto two lines that fit without squeezing, cut short only past two',
  (format) => {
    const title = 'Show HN: A small tool that turns your data exports into a video about your year'
    const cards = buildScenes('Hacker News', 2026, [
      { kind: 'stat', title: 'Points on your top story', value: 414, detail: title },
    ])
    const { ctx, calls } = recordingCtx()
    createRenderer(cards, format)(ctx, defined(cardTimes(cards)[1]).t)
    const detail = textsWithSize(calls).filter((l) => l.size === 40)
    const shown = detail.map((l) => l.text).join(' ')
    expect(detail).toHaveLength(2)
    expect(title.startsWith(shown.replace(/\u2026$/, ''))).toBe(true)
    if (format.w > format.h) expect(shown).toBe(title)
    const safeW = format.w * 0.8
    for (const line of detail)
      expect(line.text.length * line.size * charWidth).toBeLessThanOrEqual(safeW)
    expect(outside(format, calls)).toEqual([])
  },
)

test('a detail too long for two lines ends the second line with an ellipsis', () => {
  const cards = buildScenes('Hacker News', 2026, [
    { kind: 'stat', title: 'Points', value: 1, detail: 'word '.repeat(120).trim() },
  ])
  const { ctx, calls } = recordingCtx()
  createRenderer(cards, formats[0])(ctx, defined(cardTimes(cards)[1]).t)
  const detail = textsWithSize(calls).filter((l) => l.size === 40)
  expect(detail).toHaveLength(2)
  expect(defined(detail[1]).text.endsWith('…')).toBe(true)
  for (const line of detail)
    expect(line.text.length * line.size * charWidth).toBeLessThanOrEqual(formats[0].w * 0.8)
})

test.each(formats)(
  'in $name a Bluesky top post cut to 100 characters fits the card on two lines, never squeezed',
  (format) => {
    const post =
      'View counts—now available in beta—appear on posts from Nov 18 and later with 100+ views. \n\nAgain, they only appear on your own posts, and only you can see them.'
    const top = blueskySlides({
      posts: [
        { at: new Date(2026, 10, 19), text: post, likes: 1504, reposts: 74, tags: [], reply: true },
      ],
      hitPageCap: false,
    }).find((s) => s.title === 'Likes on your top post')
    assert(top?.kind === 'stat')
    const text = top.detail ?? ''
    expect([...text]).toHaveLength(100)
    const cards = buildScenes('Bluesky', 2026, [top])
    const { ctx, calls } = recordingCtx()
    createRenderer(cards, format)(ctx, defined(cardTimes(cards)[1]).t)
    const detail = textsWithSize(calls).filter((l) => l.size === 40)
    expect(detail).toHaveLength(2)
    expect(
      text.startsWith(
        detail
          .map((l) => l.text)
          .join(' ')
          .replace(/…$/, ''),
      ),
    ).toBe(true)
    for (const line of detail)
      expect(line.text.length * line.size * charWidth).toBeLessThanOrEqual(format.w * 0.8)
    expect(outside(format, calls)).toEqual([])
  },
)
