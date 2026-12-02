import { expect, test } from 'vitest'

import { netflixCsv, netflixHouseholdCsv } from './fixtures'
import { netflix } from './netflix'

const household = { 'ViewingActivity.csv': netflixHouseholdCsv }
const header = netflixHouseholdCsv.split('\n')[0]
const householdRowsStartingWith = (...prefixes: string[]) => ({
  'ViewingActivity.csv': [
    header,
    ...netflixHouseholdCsv.split('\n').filter((line) => prefixes.some((p) => line.startsWith(p))),
  ].join('\n'),
})

test('netflix.profiles gives each profile with 2026 viewing, most hours first, blank names grouped', () => {
  expect(netflix.profiles?.(household, 2026).map((p) => p.name)).toEqual([
    'Zed',
    'Sam',
    'Unknown profile',
  ])
})

test("each profile's wrap is the wrap of that profile's rows alone", () => {
  const profiles = netflix.profiles?.(household, 2026) ?? []
  expect(profiles.map((p) => p.slides)).toEqual([
    netflix.wrap(householdRowsStartingWith('Zed,'), 2026),
    netflix.wrap(householdRowsStartingWith('Sam,'), 2026),
    netflix.wrap(householdRowsStartingWith(',', ' '), 2026),
  ])
  expect(profiles[0]?.slides.map((s) => s.title)).toContain('Longest streak')
})

test('netflix.profiles gives a one-profile file one entry, the same as its wrap', () => {
  const files = { 'ViewingActivity.csv': netflixCsv }
  expect(netflix.profiles?.(files, 2026)).toEqual([
    { name: 'Sam', slides: netflix.wrap(files, 2026) },
  ])
})

test('the same files give the same wraps on every call, whatever year came before', () => {
  const files = { 'ViewingActivity.csv': netflixHouseholdCsv }
  const fresh = () => ({ 'ViewingActivity.csv': netflixHouseholdCsv })
  const first = [netflix.wrap(files, 2026), netflix.profiles?.(files, 2026)]
  netflix.wrap(files, 2025)
  expect([netflix.wrap(files, 2026), netflix.profiles?.(files, 2026)]).toEqual(first)
  expect(first).toEqual([netflix.wrap(fresh(), 2026), netflix.profiles?.(fresh(), 2026)])
})

test('netflix.profiles is empty for a year with no viewing', () => {
  expect(netflix.profiles?.(household, 2020)).toEqual([])
})

test('the household wrap adds who watched most and each favorite after the top shows', () => {
  const slides = netflix.wrap(household, 2026)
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
  expect(netflix.wrap(household, 2026)[0]).toMatchObject({
    value: 7,
    detail: '9 viewing sessions',
  })
})

test('a profile seen only in another year adds no comparison slides', () => {
  const titles = netflix.wrap(householdRowsStartingWith('Sam,'), 2026).map((s) => s.title)
  const withJo = netflix.wrap(householdRowsStartingWith('Sam,', 'Jo,'), 2026)
  expect(withJo.map((s) => s.title)).toEqual(titles)
  expect(titles).not.toContain('Who watched most')
})

test('a profile whose only rows in the year are trailers is no profile', () => {
  const files = householdRowsStartingWith('Sam,', 'Kim,')
  expect(netflix.profiles?.(files, 2026).map((p) => p.name)).toEqual(['Sam'])
  expect(netflix.wrap(files, 2026).map((s) => s.title)).not.toContain('Who watched most')
})

test('blank and whitespace-only profile names make one Unknown profile with all their rows', () => {
  const unknown = netflix.profiles?.(household, 2026).filter((p) => p.name === 'Unknown profile')
  expect(unknown).toHaveLength(1)
  expect(unknown?.[0]?.slides[0]).toMatchObject({ value: 1, detail: '3 viewing sessions' })
})
