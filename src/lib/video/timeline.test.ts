import { expect, test } from 'vitest'

import { netflixHouseholdCsv } from '@/lib/vendors/fixtures'
import * as netflix from '@/lib/vendors/netflix'
import type { Slide } from '@/types/domain'

import { buildScenes, cardTimes, sceneAt, totalDuration } from './timeline'

test('scenes are laid end to end, each lasting what its kind needs', () => {
  const scenes = buildScenes('Lyft', 2026, [
    { kind: 'stat', title: 'Rides', value: 110 },
    { kind: 'ranking', title: 'Top cities', unit: 'rides', items: [{ label: 'A', count: 2 }] },
  ])
  expect(scenes.map((s) => [s.kind, s.title, s.start, s.duration, s.leadIn])).toEqual([
    ['intro', 'Your 2026', 0, 3.5, 0],
    ['stat', 'Rides', 3.5, 3.5, 0],
    ['ranking', 'Top cities', 7, 2.3, 0],
    ['outro', 'Lyft 2026', 9.3, 5, 0],
  ])
  expect(totalDuration(scenes)).toBeCloseTo(14.3)
  expect(sceneAt(scenes, 0)).toMatchObject({ kind: 'intro', value: 'Lyft' })
  expect(sceneAt(scenes, 3.5)).toMatchObject({ title: 'Rides', value: 110 })
  expect(sceneAt(scenes, 99)).toMatchObject({ kind: 'outro' })
})

test('a lead line adds a 1.5 s lead-in before the reveal', () => {
  const items = ['A', 'B', 'C', 'D', 'E'].map((label) => ({ label, count: 1 }))
  const scenes = buildScenes('Lyft', 2026, [
    { kind: 'stat', title: 'Rides', value: 110, lead: "Let's count your rides." },
    { kind: 'stat', title: 'Busiest day', value: 'Sunday', funFact: true, lead: 'Which day?' },
    { kind: 'ranking', title: 'Top cities', unit: 'rides', items, lead: 'Where to?' },
  ])
  expect(scenes.slice(1, -1).map((s) => [s.duration, s.leadIn])).toEqual([
    [5, 1.5],
    [5, 1.5],
    [5, 1.5],
  ])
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
  expect(buildScenes('Lyft', 2026, slides).at(-1)).toMatchObject({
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

test('each card is taken 0.1 s before its scene fades out, and the share card at the very end', () => {
  const scenes = buildScenes('Lyft', 2026, [
    { kind: 'stat', title: 'Rides', value: 110 },
    { kind: 'ranking', title: 'Top cities', unit: 'rides', items: [{ label: 'A', count: 2 }] },
  ])
  expect(cardTimes(scenes).map(({ t }) => t.toFixed(2))).toEqual(['3.10', '6.60', '8.90', '14.30'])
})

test("a shared Netflix account's end card shows its top shows, not its profiles", () => {
  const slides = netflix.wrap({ 'ViewingActivity.csv': netflixHouseholdCsv }, 2026).slides
  expect(buildScenes('Netflix', 2026, slides).at(-1)).toMatchObject({
    kind: 'outro',
    tops: ['Wednesday', 'Stranger Things', 'The Bear'],
  })
})
