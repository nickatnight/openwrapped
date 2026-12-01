import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { buildScenes, sceneAt, totalDuration } from './timeline'

test('scenes are laid end to end with intro and outro, 3 s each', () => {
  const scenes = buildScenes('Uber', 2026, [{ kind: 'stat', title: 'Rides', value: 110 }])
  expect(scenes.map((s) => [s.kind, s.title, s.start, s.duration])).toEqual([
    ['intro', 'Your 2026', 0, 3],
    ['stat', 'Rides', 3, 3],
    ['outro', 'Uber 2026', 6, 3],
  ])
  expect(totalDuration(scenes)).toBe(9)
  expect(sceneAt(scenes, 0)).toMatchObject({ kind: 'intro', value: 'Uber' })
  expect(sceneAt(scenes, 3)).toMatchObject({ title: 'Rides', value: 110 })
  expect(sceneAt(scenes, 99)).toMatchObject({ kind: 'outro' })
})

const city = { kind: 'ranking', title: 'Top cities', unit: 'rides' } as const

test('the outro carries the first numeric stat and the first ranking top 3', () => {
  const slides: Slide[] = [
    { kind: 'stat', title: 'Favorite device', value: 'Apple TV' },
    { kind: 'stat', title: 'Rides taken', value: 86 },
    { kind: 'stat', title: 'Miles traveled', value: 410 },
    { ...city, items: ['A', 'B', 'C', 'D'].map((label, i) => ({ label, count: 9 - i })) },
    { ...city, title: 'Top hours', items: [{ label: 'Z', count: 1 }] },
  ]
  expect(buildScenes('Uber', 2026, slides).at(-1)).toMatchObject({
    stat: { title: 'Rides taken', value: 86 },
    tops: ['A', 'B', 'C'],
  })
})

test('the outro falls back to the first stat, and to no tops without a ranking', () => {
  const outro = buildScenes('Netflix', 2026, [
    { kind: 'stat', title: 'Favorite device', value: 'Apple TV' },
  ]).at(-1)
  expect(outro).toMatchObject({ stat: { title: 'Favorite device' }, tops: [] })
  expect(buildScenes('Netflix', 2026, [{ ...city, items: [] }]).at(-1)).toMatchObject({
    stat: undefined,
    tops: [],
  })
})
