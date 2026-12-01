import { expect, test } from 'vitest'

import { formats } from './formats'
import { createRenderer, type Ctx } from './render'
import { buildScenes, type Scenes, totalDuration } from './timeline'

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
              // About 0.6 em per character, so wider text and bigger type both take more room.
              const size = parseFloat(String(props.font).match(/([0-9.]+)px/)?.[1] ?? '10')
              return key === 'measureText'
                ? { width: String(args[0]).length * size * 0.6 }
                : gradient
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
const render = createRenderer(scenes, formats[0])
/** A time `sceneTime` seconds into scene `i`, so no test assumes how long a scene lasts. */
const into = (sc: Scenes, i: number, sceneTime: number) => sc[i]!.start + sceneTime
const textAt = (t: number) => {
  const { ctx, texts } = recordingCtx()
  render(ctx, t)
  return texts()
}

test('a stat scene draws its title, counted-up value and detail', () => {
  expect(textAt(into(scenes, 1, 2))).toEqual(['Hours watched', '110', '3 viewing sessions'])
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
    return calls.find((c) => c[0] === 'fillText' && c[1] === 'Hours watched')
  }
  expect(titleAt(0.1)?.[2]).toBe(formats[0].w / 2)
  expect(Number(titleAt(0.1)?.[3])).toBeGreaterThan(Number(titleAt(1)?.[3]))
  expect(titleAt(1)?.[3]).toBe(titleAt(2)?.[3])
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

test('the background blobs drift within a scene', () => {
  const { ctx: a, calls: before } = recordingCtx()
  const { ctx: b, calls: after } = recordingCtx()
  render(a, into(scenes, 1, 1))
  render(b, into(scenes, 1, 1.5))
  const gradients = (calls: unknown[][]) => calls.filter((c) => c[0] === 'createRadialGradient')
  expect(gradients(before).length).toBeGreaterThan(0)
  expect(gradients(before)).not.toEqual(gradients(after))
})

test.each(formats)(
  'draws the same calls for the same t in $name, whatever was drawn before',
  (format) => {
    const draw = createRenderer(scenes, format)
    // Entry, mid-wipe, a scene edge, mid-scene, and the last moments of the video.
    const { duration } = scenes[0]
    const last = scenes.length - 1
    for (const t of [
      0.6,
      duration - 0.1,
      duration + 0.1,
      into(scenes, 2, 1.3),
      into(scenes, last, 0.2),
      into(scenes, last, duration - 0.2),
    ]) {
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

type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number]
const times = ([a, b, c, d, e, f]: Matrix, [p, q, r, s, t, u]: Matrix): Matrix => [
  a * p + c * q,
  b * p + d * q,
  a * r + c * s,
  b * r + d * s,
  a * t + c * u + e,
  b * t + d * u + f,
]

/**
 * Where each fillText box and each roundRect lands on the canvas, following save/restore, translate, rotate and
 * scale. A text box runs the drawn width (capped by maxWidth) at the cap height above and below its middle line.
 */
function placed(calls: unknown[][]) {
  let m: Matrix = [1, 0, 0, 1, 0, 0]
  const stack: Matrix[] = []
  let align = 'start'
  let size = 10
  const shapes: { what: string; points: [number, number][] }[] = []
  const at = (x: number, y: number): [number, number] => [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5],
  ]
  for (const [name, ...args] of calls) {
    const [p, q, r, s] = args.map(Number) as [number, number, number, number]
    if (name === 'save') stack.push(m)
    if (name === 'restore') m = stack.pop() ?? [1, 0, 0, 1, 0, 0]
    if (name === 'translate') m = times(m, [1, 0, 0, 1, p, q])
    if (name === 'scale') m = times(m, [p, 0, 0, q, 0, 0])
    if (name === 'rotate') m = times(m, [Math.cos(p), Math.sin(p), -Math.sin(p), Math.cos(p), 0, 0])
    if (name === 'textAlign') align = String(args[0])
    if (name === 'font') size = parseFloat(String(args[0]).match(/([0-9.]+)px/)?.[1] ?? '10')
    if (name === 'roundRect')
      shapes.push({
        what: 'card',
        points: [at(p, q), at(p + r, q), at(p, q + s), at(p + r, q + s)],
      })
    if (name === 'fillText') {
      const width = Math.min(String(args[0]).length * size * 0.6, Number(args[3] ?? Infinity))
      const x0 = align === 'center' ? q - width / 2 : align === 'right' ? q - width : q
      const [top, bottom] = [r - size * 0.36, r + size * 0.36]
      shapes.push({
        what: String(args[0]),
        points: [at(x0, top), at(x0 + width, top), at(x0, bottom), at(x0 + width, bottom)],
      })
    }
  }
  return shapes
}

const outside = ({ w, h }: { w: number; h: number }, calls: unknown[][]) =>
  placed(calls)
    // The progress indicator lives above the safe area by design.
    .filter(({ points }) => points.some(([, y]) => y >= h * 0.1))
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
    fact: true,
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

/** The transform in force when the first roundRect filled with `fill` is drawn, and the texts drawn under it. */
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
  // The first data scene is on lavender, whose accent is mint.
  const { ctx, calls } = recordingCtx()
  render(ctx, into(scenes, 1, 2))
  const key = card(calls, mint)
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
    return card(calls, mint).scale
  }
  const samples = Array.from({ length: 60 }, (_, i) => scaleAt(i * 0.025))
  const visible = samples.filter((k) => k > 0)
  expect(Math.min(...visible)).toBeCloseTo(0.8, 1)
  expect(Math.max(...samples)).toBeCloseTo(1.05, 2)
  expect(scaleAt(1.5)).toBe(1)
})

test('a fun fact gets a "Fun fact" pill and a smaller card than a big number', () => {
  const value = { kind: 'stat', title: 'Busiest day', value: 12 } as const
  const both = buildScenes('Uber', 2026, [value, { ...value, fact: true }])
  const draw = createRenderer(both, formats[0])
  const at = (t: number) => {
    const { ctx, calls, texts } = recordingCtx()
    draw(ctx, t)
    return { calls, texts: texts() }
  }
  const big = at(into(both, 1, 2))
  const fact = at(into(both, 2, 2))
  expect(big.texts).not.toContain('Fun fact')
  expect(fact.texts.slice(0, 2)).toEqual(['Fun fact', 'Busiest day'])
  // Scene 1 is lavender (mint card) and scene 2 butter (pink card).
  expect(card(fact.calls, pink).height).toBeLessThan(card(big.calls, mint).height * 0.8)
})

test('a top list draws its title, then a pill per item with rank, label and count', () => {
  expect(textAt(into(scenes, 2, 2))).toEqual([
    'Top shows',
    '1',
    'Stranger Things',
    '2 sessions',
    '2',
    'The Bear',
    '1 sessions',
  ])
})

/** The fill of each list pill (a roundRect taller than the progress indicator), in drawing order. */
function pillFills(calls: unknown[][]) {
  let style: unknown
  return calls.flatMap((c) => {
    if (c[0] === 'fillStyle') style = c[1]
    return c[0] === 'roundRect' && Number(c[4]) > 40 ? [style] : []
  })
}

test('the first pill is the accent and the rest share one quieter tint', () => {
  const { ctx, calls } = recordingCtx()
  createRenderer(fiveShows, formats[0])(ctx, into(fiveShows, 1, 2))
  // The list is the first data scene, on lavender, whose accent is mint.
  const [first, ...rest] = pillFills(calls)
  expect(first).toBe(mint)
  expect(rest).toHaveLength(4)
  expect(new Set(rest).size).toBe(1)
  expect(rest[0]).not.toBe(mint)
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
  const gaps = firstSeen.slice(1).map((ms, i) => ms - firstSeen[i]!)
  // Sampled every 2 ms, so a gap is known to within 4 ms.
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
  const { start, duration } = longList[1]!
  for (let t = start; t < start + duration; t += 0.05) {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    expect(outside(format, calls), `at ${t.toFixed(2)} s`).toEqual([])
  }
})

test('a label too long for its pill is cut short with an ellipsis', () => {
  const { ctx, texts } = recordingCtx()
  createRenderer(longList, formats[1]!)(ctx, into(longList, 1, 2))
  const labels = texts().filter((x) => String(x).startsWith('Golden Wok'))
  expect(labels).toHaveLength(5)
  for (const label of labels) expect(String(label)).toMatch(/\u2026$/)
})

const share = buildScenes('DoorDash', 2026, [
  { kind: 'stat', title: 'Busiest month', value: 'March', fact: true },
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
  expect(texts()).toEqual(['Your 2026', 'DoorDash'])
  // The intro is on pink, whose accent is butter.
  expect(card(calls, butter).texts).toEqual(['DoorDash'])
  expect(card(calls, butter).degrees).not.toBe(0)
})

test('the outro shows the wrap, its headline stat, top 3 and where to get one', () => {
  const { ctx, texts } = recordingCtx()
  createRenderer(share, formats[0])(ctx, end)
  expect(texts()).toEqual([
    'DoorDash 2026',
    'Orders placed',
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
    expect(a.calls).toEqual(b.calls)
  },
)

test('the progress indicator draws a dot per scene, the current one as a longer pill', () => {
  const widthsAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    createRenderer(share, formats[0])(ctx, t)
    return (
      calls
        // Progress marks are the only roundRects shorter than 20 px at 1080.
        .filter((c) => c[0] === 'roundRect' && Number(c[4]) < 20)
        .map((c) => Number(c[3]))
    )
  }
  for (const [i, s] of share.entries()) {
    const widths = widthsAt(s.start + 1)
    expect(widths).toHaveLength(share.length)
    expect(widths.indexOf(Math.max(...widths))).toBe(i)
    expect(new Set(widths.filter((_, j) => j !== i)).size).toBe(1)
  }
})

test.each(formats)('in $name every scene of the video stays inside the safe area', (format) => {
  const draw = createRenderer(share, format)
  for (let t = 0; t < end; t += 0.1) {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    expect(outside(format, calls), `at ${t.toFixed(1)} s`).toEqual([])
  }
})
