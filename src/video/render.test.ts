import { describe, expect, test } from 'vitest'
import { formats } from './formats'
import { createRenderer, type Ctx } from './render'
import { templates } from './templates'
import { buildScenes } from './timeline'

/** A fake 2D context that logs every method call and property write with its arguments. */
function recordingCtx() {
  const calls: unknown[][] = []
  const props: Record<string, unknown> = { font: '10px sans-serif', globalAlpha: 1 }
  const gradient = { addColorStop: (...args: unknown[]) => void calls.push(['addColorStop', ...args]) }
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
  { kind: 'ranking', title: 'Top shows', unit: 'sessions', items: [{ label: 'Stranger Things', count: 2 }, { label: 'The Bear', count: 1 }] },
])
const brand = { vendor: 'Netflix', year: 2026 }
const render = createRenderer(scenes, templates[0], formats[0], brand)
const textAt = (t: number) => {
  const { ctx, texts } = recordingCtx()
  render(ctx, t)
  return texts()
}

test('a stat scene draws its title, counted-up value and detail', () => {
  expect(textAt(2.5 + 3)).toEqual(['Hours watched', '110', '3 viewing sessions', 'OpenWrapped · Netflix 2026'])
})

test('a ranking scene draws the top item and the numbered list', () => {
  expect(textAt(6 + 3)).toEqual(['Top shows', 'Stranger Things', '1. Stranger Things (2 sessions)', '2. The Bear (1 sessions)', 'OpenWrapped · Netflix 2026'])
})

test('the footer wordmark shows on data scenes but not on the closing scene', () => {
  expect(textAt(0.5)).toContain('OpenWrapped · Netflix 2026')
  expect(textAt(9.5 + 1.2)).toEqual(['Get yours at', 'OpenWrapped', 'Made in your browser, from your own data'])
})

test('a stat scene shows a partly counted value mid-count', () => {
  const value = Number(textAt(2.5 + 0.9)[1])
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThan(110)
})

test('a scene draws an entry accent behind the value early on, gone by its middle', () => {
  // A blank background, so every stroke comes from the scene itself.
  const draw = createRenderer(scenes, { ...templates[0], background: () => {} }, formats[0], brand)
  const strokesAt = (t: number) => {
    const { ctx, calls } = recordingCtx()
    draw(ctx, t)
    return calls.filter((c) => c[0] === 'stroke').length
  }
  expect(strokesAt(2.5 + 0.6)).toBeGreaterThan(0)
  expect(strokesAt(2.5 + 1.75)).toBe(0)
})

test('a ranking scene draws bars proportional to the counts, labelled with the list', () => {
  const ranked = buildScenes('Netflix', 2026, [
    { kind: 'ranking', title: 'Top shows', unit: 'sessions', items: [{ label: 'Dark', count: 4 }, { label: 'Arcane', count: 2 }, { label: 'Ozark', count: 1 }] },
  ])
  const { ctx, calls, texts } = recordingCtx()
  createRenderer(ranked, { ...templates[0], background: () => {} }, formats[0], brand)(ctx, 2.5 + 3)
  const widths = calls.filter((c) => c[0] === 'roundRect').map((c) => Number(c[3]))
  const full = Math.max(...widths)
  expect(widths).toEqual(expect.arrayContaining([full, full / 2, full / 4]))
  expect(texts()).toEqual(expect.arrayContaining(['1. Dark (4 sessions)', '2. Arcane (2 sessions)', '3. Ozark (1 sessions)']))
})

describe.each(templates)('$name template', (tpl) => {
  test.each(formats)('draws the same calls for the same t in $name', (format) => {
    const draw = createRenderer(scenes, tpl, format, brand)
    const a = recordingCtx()
    const b = recordingCtx()
    draw(a.ctx, 7.3)
    draw(b.ctx, 7.3)
    expect(a.calls.length).toBeGreaterThan(0)
    expect(a.calls).toEqual(b.calls)
  })

  test('its background moves within a scene', () => {
    const { w, h } = formats[0]
    const a = recordingCtx()
    const b = recordingCtx()
    tpl.background(a.ctx, 3, w, h)
    tpl.background(b.ctx, 3.5, w, h)
    expect(a.calls).not.toEqual(b.calls)
  })
})
