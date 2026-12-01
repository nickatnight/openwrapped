import { expect, test } from 'vitest'

import {
  busiestDay,
  busiestMonth,
  funFacts,
  longestStreak,
  monthBlocks,
  mostCommon,
  streakBlocks,
  weekdayBlocks,
} from './stats'

test('mostCommon picks the most frequent item, or empty for no items', () => {
  expect(mostCommon(['iPhone', 'Apple TV', 'Apple TV'])).toBe('Apple TV')
  expect(mostCommon([])).toBe('')
})

const at = (month: number, day: number, hour = 12, year = 2026) =>
  new Date(year, month - 1, day, hour)

test('busiestDay counts events per calendar day', () => {
  expect(busiestDay([at(5, 17, 9), at(3, 1), at(5, 17, 23), at(5, 17, 0)])).toEqual({
    day: at(5, 17, 0),
    count: 3,
  })
})

test('busiestDay gives a tie to the earliest day, whatever the order', () => {
  expect(busiestDay([at(6, 2), at(6, 2), at(4, 9), at(4, 9)])).toEqual({
    day: at(4, 9, 0),
    count: 2,
  })
})

test('busiestDay on a single event is that day, and on none is nothing', () => {
  expect(busiestDay([at(1, 1, 0)])).toEqual({ day: at(1, 1, 0), count: 1 })
  expect(busiestDay([])).toBeUndefined()
})

test('longestStreak counts consecutive days with at least one event', () => {
  const days = [at(3, 1), at(3, 2), at(3, 2, 22), at(3, 3), at(3, 5), at(3, 6)]
  expect(longestStreak(days)).toBe(3)
})

test('longestStreak runs across a year end', () => {
  expect(longestStreak([at(1, 1, 1, 2027), at(12, 31, 23), at(12, 30)])).toBe(3)
})

test('longestStreak is 1 for a single day and 0 for no events', () => {
  expect(longestStreak([at(7, 4, 8), at(7, 4, 20)])).toBe(1)
  expect(longestStreak([])).toBe(0)
})

test('longestStreak and busiestDay follow the local calendar across a DST change', () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).not.toBe(
      new Date(2026, 2, 7, 12).getTimezoneOffset(),
    )
    expect(longestStreak([at(3, 7, 23), at(3, 8, 23), at(3, 9, 0)])).toBe(3)
    expect(busiestDay([at(3, 8, 0), at(3, 8, 23), at(3, 9, 0)])?.count).toBe(2)
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('monthBlocks counts events in each month, January to December', () => {
  const blocks = monthBlocks([at(1, 5), at(3, 1), at(3, 31, 23), at(12, 25)])
  expect(blocks.map((b) => b.label).join('')).toBe('JFMAMJJASOND')
  expect(blocks.map((b) => b.count)).toEqual([1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 1])
})

test('weekdayBlocks counts events per weekday, Monday first', () => {
  const blocks = weekdayBlocks([at(5, 4), at(5, 11), at(5, 10), at(5, 6, 23)])
  expect(blocks.map((b) => b.label).join('')).toBe('MTWTFSS')
  expect(blocks.map((b) => b.count)).toEqual([2, 0, 1, 0, 0, 0, 1])
})

test('streakBlocks marks the longest streak with 2 quiet days either side', () => {
  const blocks = streakBlocks([at(4, 29), at(4, 30), at(4, 30, 20), at(5, 1), at(5, 9)])
  expect(blocks).toEqual([
    { label: 'M', count: 0 },
    { label: 'T', count: 0 },
    { label: 'W', count: 1 },
    { label: 'T', count: 1 },
    { label: 'F', count: 1 },
    { label: 'S', count: 0 },
    { label: 'S', count: 0 },
  ])
  expect(streakBlocks([])).toEqual([])
})

test('streakBlocks shows only the last 28 days of a longer streak, then its 2 quiet days', () => {
  const days = Array.from({ length: 60 }, (_, i) => at(1, 10 + i))
  const blocks = streakBlocks(days)
  expect(blocks.map((b) => b.count)).toEqual([...Array(28).fill(1), 0, 0])
})

test('busiestMonth gives a tie to the earlier month, whatever the order', () => {
  expect(busiestMonth([at(9, 1), at(9, 2), at(4, 1), at(4, 2)])).toBe('April')
  expect(busiestMonth([])).toBe('')
})

test('the month chart highlights the busiest month, the earlier one on a tie', () => {
  const blocks = monthBlocks([at(9, 1), at(9, 2), at(4, 1), at(4, 2), at(1, 3)])
  expect(blocks.filter((b) => b.highlight).map((b) => b.label)).toEqual(['A'])
  expect(blocks[3]).toMatchObject({ count: 2, highlight: true })
})

test("the busiest day's chart highlights the card's weekday when it ties for the peak", () => {
  const dates = [at(5, 17, 9), at(5, 17, 12), at(5, 17, 20), at(5, 5), at(5, 12), at(5, 12, 18)]
  const [busiest] = funFacts(dates, 'rides')
  expect(busiest?.blocks?.filter((b) => b.highlight).map((b) => b.label)).toEqual(['S'])
  expect(busiest?.blocks?.[6]).toMatchObject({ count: 3, highlight: true })
})

test("the busiest day's chart highlights the busiest weekday when the card's weekday is not the peak", () => {
  const dates = [
    at(5, 17, 9),
    at(5, 17, 12),
    at(5, 17, 20),
    at(5, 5),
    at(5, 12),
    at(5, 19),
    at(5, 26),
  ]
  const [busiest] = funFacts(dates, 'rides')
  expect(busiest?.value).toBe('Sunday, May 17')
  expect(busiest?.blocks?.map((b) => b.count)).toEqual([0, 4, 0, 0, 0, 0, 3])
  expect(busiest?.blocks?.filter((b) => b.highlight).map((b) => b.label)).toEqual(['T'])
  expect(busiest?.blocks?.[1]).toMatchObject({ highlight: true })
})
