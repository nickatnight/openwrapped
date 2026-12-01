import { expect, test } from 'vitest'

import { formats } from './formats'
import { createRenderer, type Ctx } from './render'
import { templates } from './templates'
import { buildScenes } from './timeline'

function recordingCtx() {
  const texts: string[] = []
  const ctx = {
    font: '10px sans-serif',
    fillStyle: '',
    globalAlpha: 1,
    textAlign: 'start',
    textBaseline: 'alphabetic',
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillText: (text: string) => void texts.push(text),
    fillRect: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
  }
  return { ctx: ctx as unknown as Ctx, texts }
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
const render = createRenderer(scenes, templates[0], formats[0])
const textAt = (t: number) => {
  const { ctx, texts } = recordingCtx()
  render(ctx, t)
  return texts
}

test('a stat scene draws its title, counted-up value and detail', () => {
  expect(textAt(2.5 + 3)).toEqual(['Hours watched', '110', '3 viewing sessions'])
})

test('a ranking scene draws the top item and the numbered list', () => {
  expect(textAt(6 + 3)).toEqual([
    'Top shows',
    'Stranger Things',
    '1. Stranger Things (2 sessions)',
    '2. The Bear (1 sessions)',
  ])
})

test('a stat scene shows a partly counted value mid-count', () => {
  const value = Number(textAt(2.5 + 0.9)[1])
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThan(110)
})
