import { expect, test } from 'vitest'

import { buildScenes, sceneAt, totalDuration } from './timeline'

test('scenes are laid end to end with intro and outro', () => {
  const scenes = buildScenes('Uber', 2026, [{ kind: 'stat', title: 'Rides', value: 110 }])
  expect(
    scenes.map((s) => [s.title, s.kind === 'stat' ? s.value : s.kind, s.start, s.duration]),
  ).toEqual([
    ['Your 2026 on', 'Uber', 0, 2.5],
    ['Rides', 110, 2.5, 3.5],
    ['Get yours at', 'OpenWrapped', 6, 2.5],
  ])
  expect(totalDuration(scenes)).toBe(8.5)
  expect(sceneAt(scenes, 0)).toMatchObject({ title: 'Your 2026 on', value: 'Uber' })
  expect(sceneAt(scenes, 2.5)).toMatchObject({ title: 'Rides', value: 110 })
  expect(sceneAt(scenes, 99)).toMatchObject({ title: 'Get yours at', value: 'OpenWrapped' })
})
