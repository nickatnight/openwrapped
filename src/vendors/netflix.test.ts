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

test('the household wrap adds who watched most after the hours and each favorite after the top shows', () => {
  const slides = netflix.wrap(household, 2026)
  expect(slides.map((s) => s.title).slice(0, 5)).toEqual([
    'Hours watched',
    'Who watched most',
    'Top shows',
    "Everyone's favorite",
    'Late-night sessions',
  ])
  expect(slides[1]).toEqual({
    kind: 'ranking',
    title: 'Who watched most',
    lead: 'Who watched the most?',
    unit: 'hours',
    items: [
      { label: 'Alex', count: 4 },
      { label: 'Sam', count: 2 },
      { label: 'Unknown profile', count: 0 },
    ],
  })
  expect(slides[3]).toEqual({
    kind: 'ranking',
    title: "Everyone's favorite",
    lead: 'What did each profile love?',
    unit: 'sessions',
    items: [
      { label: 'Alex: Dark', count: 2 },
      { label: 'Sam: Stranger Things', count: 2 },
      { label: 'Unknown profile: Wednesday', count: 1 },
    ],
  })
})

test('the household wrap counts every profile in its hours', () => {
  expect(netflix.wrap(household, 2026)[0]).toMatchObject({
    value: 7,
    detail: '7 viewing sessions',
  })
})

test('a profile seen only in another year adds no comparison slides', () => {
  const titles = netflix.wrap(only('Sam,'), 2026).map((s) => s.title)
  const withJo = netflix.wrap(
    {
      'ViewingActivity.csv': `${only('Sam,')['ViewingActivity.csv']}\n${netflixHouseholdCsv.split('\n').find((l) => l.startsWith('Jo,'))}\n`,
    },
    2026,
  )
  expect(withJo.map((s) => s.title)).toEqual(titles)
  expect(titles).not.toContain('Who watched most')
})
