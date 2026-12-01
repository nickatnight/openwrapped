import { expect, test } from 'vitest'

import { formats } from './formats'
import { createRenderer, type Ctx } from './render'
import { buildScenes } from './timeline'

function recordingCtx() {
  const calls: unknown[][] = []
  const props: Record<string, unknown> = { font: '10px sans-serif', globalAlpha: 1 }
  const gradient = {
    addColorStop: (...args: unknown[]) => void calls.push(['addColorStop', ...args]),
  }
  const ctx = new Proxy(
    {},
    {
      get: (_, key: string) =>
        key in props
          ? props[key]
          : (...args: unknown[]) => {
              calls.push([key, ...args])
              return key === 'measureText' ? { width: String(args[0]).length * 10 } : gradient
            },
      set: (_, key: string, value: unknown) => {
        props[key] = value
        calls.push([key, typeof value === 'object' ? 'gradient' : value])
        return true
      },
    },
  )
  const texts = () => calls.filter((c) => c[0] === 'fillText').map((c) => c[1])
  return { ctx: ctx as Ctx, calls, texts }
}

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
const brand = { vendor: 'Netflix', year: 2026 }
const render = createRenderer(scenes, formats[0], brand)
const textAt = (t: number) => {
  const { ctx, texts } = recordingCtx()
  render(ctx, t)
  return texts()
}

test('a stat scene draws its title, counted-up value and detail', () => {
  expect(textAt(3 + 2)).toEqual([
    'Hours watched',
    '110',
    '3 viewing sessions',
    'OpenWrapped · Netflix 2026',
  ])
})

test('a ranking scene draws the top item and the numbered list', () => {
  expect(textAt(6 + 2)).toEqual([
    'Top shows',
    'Stranger Things',
    '1. Stranger Things (2 sessions)',
    '2. The Bear (1 sessions)',
    'OpenWrapped · Netflix 2026',
  ])
})

test('the footer wordmark shows on data scenes but not on the closing scene', () => {
  expect(textAt(0.5)).toContain('OpenWrapped · Netflix 2026')
  expect(textAt(9 + 1.2)).toEqual([
    'Get yours at',
    'OpenWrapped',
    'Made in your browser, from your own data',
  ])
})

test('a stat scene shows a partly counted value mid-count', () => {
  const value = Number(textAt(3 + 0.9)[1])
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThan(110)
})

/** Widths of the bar fills, in drawing order: the roundRects drawn while fillStyle is the accent. */
function fillWidths(calls: unknown[][], accent: string) {
  let style: unknown
  const widths: number[] = []
  for (const c of calls) {
    if (c[0] === 'fillStyle') style = c[1]
    if (c[0] === 'roundRect' && style === accent) widths.push(Number(c[3]))
  }
  return widths
}

/** Each fillText's y on the canvas, following save/restore, translate and scale. */
function textYs(calls: unknown[][]) {
  const stack: [number, number][] = []
  let [ty, k] = [0, 1]
  const ys: { text: string; y: number }[] = []
  for (const c of calls) {
    if (c[0] === 'save') stack.push([ty, k])
    if (c[0] === 'restore') [ty, k] = stack.pop() ?? [0, 1]
    if (c[0] === 'translate') ty += k * Number(c[2])
    if (c[0] === 'scale') k *= Number(c[2])
    if (c[0] === 'fillText') ys.push({ text: String(c[1]), y: ty + k * Number(c[3]) })
  }
  return ys
}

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

test('a scene draws an entry accent behind the value early on, gone by its middle', () => {
  const draw = createRenderer(scenes, formats[0], brand)
  const strokesAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    return calls.filter((c) => c[0] === 'stroke').length
  }
  expect(strokesAt(3 + 0.6)).toBeGreaterThan(0)
  expect(strokesAt(3 + 1.75)).toBe(0)
})

test('the entry accent is a ring centred on the headline', () => {
  const { ctx, calls } = recordingCtx()
  createRenderer(scenes, formats[0], brand)(ctx, 3 + 0.6)
  const ring = calls.find((c) => c[0] === 'arc')
  const headline = calls.find((c) => c[0] === 'translate')
  expect(ring?.slice(1, 3)).toEqual(headline?.slice(1, 3))
  expect(Number(ring?.[3])).toBeGreaterThan(0)
})

test('the headline pops in past full size and settles at it', () => {
  const scaleAt = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(scenes, formats[0], brand)(ctx, 3 + sceneTime)
    return Number(calls.find((c) => c[0] === 'scale')?.[1])
  }
  expect(scaleAt(0.35)).toBeLessThan(1)
  expect(scaleAt(0.65)).toBeGreaterThan(1)
  expect(scaleAt(1.5)).toBe(1)
})

test('the title slides in from the left and settles centred', () => {
  const titleXAt = (sceneTime: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(scenes, formats[0], brand)(ctx, 3 + sceneTime)
    return Number(calls.find((c) => c[0] === 'fillText')?.[2])
  }
  expect(titleXAt(0.1)).toBeLessThan(formats[0].w / 2)
  expect(titleXAt(1)).toBe(formats[0].w / 2)
})

test('a ranking scene draws bars proportional to the counts, labelled with the list', () => {
  const ranked = buildScenes('Netflix', 2026, [
    {
      kind: 'ranking',
      title: 'Top shows',
      unit: 'sessions',
      items: [
        { label: 'Dark', count: 4 },
        { label: 'Arcane', count: 2 },
        { label: 'Ozark', count: 1 },
      ],
    },
  ])
  const { ctx, calls, texts } = recordingCtx()
  createRenderer(ranked, formats[0], brand)(ctx, 3 + 2)
  const track = Number(calls.find((c) => c[0] === 'roundRect')?.[3])
  expect(fillWidths(calls, mint)).toEqual([track, track / 2, track / 4])
  expect(texts()).toEqual(
    expect.arrayContaining([
      '1. Dark (4 sessions)',
      '2. Arcane (2 sessions)',
      '3. Ozark (1 sessions)',
    ]),
  )
})

test('ranking bars grow in one after another', () => {
  const grownAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(fiveShows, formats[0], brand)(ctx, t)
    return fillWidths(calls, mint)
  }
  const final = grownAt(3 + 2)
  const early = grownAt(3 + 1.2).map((wd, i) => wd / final[i]!)
  for (let i = 1; i < early.length; i++) expect(early[i]).toBeLessThan(early[i - 1]!)
})

test.each(formats)(
  'in $name the bars stay above the footer and all text stays on screen',
  (format) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(fiveShows, format, brand)(ctx, 3 + 2)
    const barsBottom = Math.max(
      ...calls.filter((c) => c[0] === 'roundRect').map((c) => Number(c[2]) + Number(c[4])),
    )
    const ys = textYs(calls)
    const footer = ys.find((y) => y.text.startsWith('OpenWrapped ·'))
    expect(barsBottom).toBeLessThan(footer!.y)
    for (const { y } of ys) expect(y).toBeGreaterThan(0)
    for (const { y } of ys) expect(y).toBeLessThan(format.h)
  },
)

test('in 16:9 a two-line headline stays clear of the title', () => {
  const long = buildScenes('Netflix', 2026, [
    {
      kind: 'ranking',
      title: 'Top shows',
      unit: 'sessions',
      items: [{ label: Array(25).fill('Longname').join(' '), count: 1 }],
    },
  ])
  const { ctx, calls } = recordingCtx()
  createRenderer(long, { name: '16:9', w: 1920, h: 1080 }, brand)(ctx, 3 + 2)
  const title = Number(calls.find((c) => c[0] === 'fillText')?.[3])
  const start = calls.findIndex((c) => c[0] === 'translate')
  const headlineY = Number(calls[start]?.[2])
  const inHeadline = calls.slice(
    start,
    calls.findIndex((c, i) => i > start && c[0] === 'restore'),
  )
  const lines = inHeadline.filter((c) => c[0] === 'fillText').length
  const size = parseFloat(
    String(inHeadline.filter((c) => c[0] === 'font').at(-1)?.[1]).split(' ')[1]!,
  )
  expect(lines).toBe(2)
  expect((lines * size * 1.1) / 2).toBeLessThan(headlineY - title)
})

test('a very long top label never asks for a bar with a negative size', () => {
  const huge = buildScenes('Netflix', 2026, [
    {
      kind: 'ranking',
      title: 'Top',
      unit: 'x',
      items: [{ label: Array(600).fill('word').join(' '), count: 1 }],
    },
  ])
  const { ctx, calls } = recordingCtx()
  createRenderer(huge, { name: '16:9', w: 1920, h: 1080 }, brand)(ctx, 3 + 2)
  // A browser's roundRect throws on a negative radius, which would stop preview and export.
  for (const c of calls.filter((c) => c[0] === 'roundRect')) {
    expect(Number(c[4])).toBeGreaterThanOrEqual(0)
    expect(Number(c[5])).toBeGreaterThanOrEqual(0)
  }
})

const pink = '#F0658A'
const lavender = '#7C5CFA'
const butter = '#FFD84D'
const mint = '#6FF2B0'

/** The first colour each frame fills with, which is its background. */
const backgroundAt = (draw: (ctx: Ctx, t: number) => void, t: number) => {
  const { ctx, calls } = recordingCtx()
  draw(ctx, t)
  return calls.find((c) => c[0] === 'fillStyle')?.[1]
}

test('scene backgrounds rotate pink, lavender, butter, mint from the intro on', () => {
  const stat = { kind: 'stat', title: 'Rides', value: 1 } as const
  const many = buildScenes('Uber', 2026, [stat, stat, stat, stat, stat])
  const draw = createRenderer(many, formats[0], brand)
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
  expect(fillsAt(1.5)).not.toContain(lavender)
  expect(fillsAt(2.6)).not.toContain(lavender)
  expect(fillsAt(2.85)).toContain(lavender)
  expect(fillsAt(3 + 1.5)[0]).toBe(lavender)
})

test('the background blobs drift within a scene', () => {
  const { ctx: a, calls: before } = recordingCtx()
  const { ctx: b, calls: after } = recordingCtx()
  render(a, 4)
  render(b, 4.5)
  const gradients = (calls: unknown[][]) => calls.filter((c) => c[0] === 'createRadialGradient')
  expect(gradients(before).length).toBeGreaterThan(0)
  expect(gradients(before)).not.toEqual(gradients(after))
})

test.each(formats)(
  'draws the same calls for the same t in $name, whatever was drawn before',
  (format) => {
    const draw = createRenderer(scenes, format, brand)
    for (const t of [0.6, 2.9, 3.1, 7.3, 8.85, 11.8]) {
      const a = recordingCtx()
      const b = recordingCtx()
      draw(a.ctx, t)
      draw(recordingCtx().ctx, t + 1.7)
      draw(b.ctx, t)
      expect(a.calls.length).toBeGreaterThan(0)
      expect(a.calls).toEqual(b.calls)
    }
  },
)
