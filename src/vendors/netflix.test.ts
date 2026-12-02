import { expect, test } from 'vitest'

import { netflixCsv, netflixHouseholdCsv } from './fixtures'
import { netflix } from './netflix'

const household = { 'ViewingActivity.csv': netflixHouseholdCsv }
const header = netflixHouseholdCsv.split('\n')[0]
// The household file cut down to the rows whose line starts with `prefix`.
const only = (prefix: string) => ({
  'ViewingActivity.csv': [
    header,
    ...netflixHouseholdCsv.split('\n').filter((line) => line.startsWith(prefix)),
  ].join('\n'),
})

test('netflix.profiles gives each profile with 2026 viewing, most hours first, blank names grouped', () => {
  expect(netflix.profiles?.(household, 2026).map((p) => p.name)).toEqual([
    'Alex',
    'Sam',
    'Unknown profile',
  ])
})

test("each profile's wrap is the wrap of that profile's rows alone", () => {
  const profiles = netflix.profiles?.(household, 2026) ?? []
  expect(profiles.map((p) => p.slides)).toEqual([
    netflix.wrap(only('Alex,'), 2026),
    netflix.wrap(only('Sam,'), 2026),
    netflix.wrap(only(','), 2026),
  ])
  expect(profiles[0]?.slides.map((s) => s.title)).toContain('Longest streak')
})

test('netflix.profiles gives a one-profile file one entry, the same as its wrap', () => {
  const files = { 'ViewingActivity.csv': netflixCsv }
  expect(netflix.profiles?.(files, 2026)).toEqual([
    { name: 'Sam', slides: netflix.wrap(files, 2026) },
  ])
})

test('netflix.profiles is empty for a year with no viewing', () => {
  expect(netflix.profiles?.(household, 2020)).toEqual([])
})
