import { expect, test } from 'vitest'

import { buildScenes, sceneAt, totalDuration } from './timeline'

test('scenes are laid end to end with intro and outro, 3 s each', () => {
  const scenes = buildScenes('Uber', 2026, [{ kind: 'stat', title: 'Rides', value: 110 }])
  expect(
    scenes.map((s) => [s.title, s.kind === 'stat' ? s.value : s.kind, s.start, s.duration]),
  ).toEqual([
    ['Your 2026 on', 'Uber', 0, 3],
    ['Rides', 110, 3, 3],
    ['Get yours at', 'OpenWrapped', 6, 3],
  ])
  expect(totalDuration(scenes)).toBe(9)
  expect(sceneAt(scenes, 0)).toMatchObject({ title: 'Your 2026 on', value: 'Uber' })
  expect(sceneAt(scenes, 3)).toMatchObject({ title: 'Rides', value: 110 })
  expect(sceneAt(scenes, 99)).toMatchObject({ title: 'Get yours at', value: 'OpenWrapped' })
})
