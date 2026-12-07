import { expect, test } from 'vitest'

import { netflixCsv, netflixHouseholdCsv } from './fixtures'
import * as netflix from './netflix'

const household = { 'ViewingActivity.csv': netflixHouseholdCsv }
const header = netflixHouseholdCsv.split('\n')[0]
const householdRowsStartingWith = (...prefixes: string[]) => ({
  'ViewingActivity.csv': [
    header,
    ...netflixHouseholdCsv.split('\n').filter((line) => prefixes.some((p) => line.startsWith(p))),
  ].join('\n'),
})

test('the household wrap gives each profile with 2026 viewing, most hours first, blank names grouped', () => {
  expect(netflix.wrap(household, 2026).profiles?.map((p) => p.name)).toEqual([
    'Zed',
    'Sam',
    'Unknown profile',
  ])
})

test("each profile's wrap is the wrap of that profile's rows alone", () => {
  const profiles = netflix.wrap(household, 2026).profiles ?? []
  expect(profiles.map((p) => p.slides)).toEqual([
    netflix.wrap(householdRowsStartingWith('Zed,'), 2026).slides,
    netflix.wrap(householdRowsStartingWith('Sam,'), 2026).slides,
    netflix.wrap(householdRowsStartingWith(',', ' '), 2026).slides,
  ])
  expect(profiles[0]?.slides.map((s) => s.title)).toContain('Longest streak')
})

test('a one-profile file gives no profiles', () => {
  expect(netflix.wrap({ 'ViewingActivity.csv': netflixCsv }, 2026).profiles).toBeUndefined()
})

test('a year with no viewing gives no slides and no profiles', () => {
  expect(netflix.wrap(household, 2020)).toEqual({ slides: [] })
})

test('the household wrap adds who watched most and each favorite after the top shows', () => {
  const slides = netflix.wrap(household, 2026).slides
  expect(slides.map((s) => s.title).slice(0, 5)).toEqual([
    'Hours watched',
    'Top shows',
    'Who watched most',
    "Everyone's favorite",
    'Late-night sessions',
  ])
  expect(slides[2]).toEqual({
    kind: 'ranking',
    title: 'Who watched most',
    lead: 'Who watched the most?',
    unit: 'hours',
    items: [
      { label: 'Zed', count: 4 },
      { label: 'Sam', count: 2 },
      { label: 'Unknown profile', count: 1 },
    ],
  })
  expect(slides[3]).toEqual({
    kind: 'ranking',
    title: "Everyone's favorite",
    lead: 'What did each profile love?',
    unit: 'sessions',
    items: [
      { label: 'Unknown profile: Wednesday', count: 3 },
      { label: 'Zed: Dark', count: 2 },
      { label: 'Sam: Stranger Things', count: 2 },
    ],
  })
})

test('the household wrap counts every profile in its hours', () => {
  expect(netflix.wrap(household, 2026).slides[0]).toMatchObject({
    value: 7,
    detail: '9 viewing sessions',
  })
})

test('a profile seen only in another year adds no comparison slides', () => {
  const titles = netflix.wrap(householdRowsStartingWith('Sam,'), 2026).slides.map((s) => s.title)
  const withJo = netflix.wrap(householdRowsStartingWith('Sam,', 'Jo,'), 2026).slides
  expect(withJo.map((s) => s.title)).toEqual(titles)
  expect(titles).not.toContain('Who watched most')
})

test('a profile whose only rows in the year are trailers is no profile', () => {
  const files = householdRowsStartingWith('Sam,', 'Kim,')
  const { slides, profiles } = netflix.wrap(files, 2026)
  expect(profiles).toBeUndefined()
  expect(slides.map((s) => s.title)).not.toContain('Who watched most')
})

test('blank and whitespace-only profile names make one Unknown profile with all their rows', () => {
  const unknown = netflix
    .wrap(household, 2026)
    .profiles?.filter((p) => p.name === 'Unknown profile')
  expect(unknown).toHaveLength(1)
  expect(unknown?.[0]?.slides[0]).toMatchObject({ value: 1, detail: '3 viewing sessions' })
})
