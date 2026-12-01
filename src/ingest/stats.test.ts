import { expect, test } from 'vitest'

import { busiestDay, longestStreak, mostCommon } from './stats'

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
    // Clocks went forward on 8 March 2026, so that local day is 23 hours long.
    expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).not.toBe(
      new Date(2026, 2, 7, 12).getTimezoneOffset(),
    )
    expect(longestStreak([at(3, 7, 23), at(3, 8, 23), at(3, 9, 0)])).toBe(3)
    expect(busiestDay([at(3, 8, 0), at(3, 8, 23), at(3, 9, 0)])?.count).toBe(2)
  } finally {
    process.env.TZ = tz
  }
})
