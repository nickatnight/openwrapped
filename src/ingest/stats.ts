import type { RankingSlide, StatSlide } from '../domain'

export function top(items: string[], n = 5): [string, number][] {
  const counts = new Map<string, number>()
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, n)
}

export const ranking = (title: string, items: string[], unit: string): RankingSlide => ({
  kind: 'ranking',
  title,
  items: top(items).map(([label, count]) => ({ label, count })),
  unit,
})

export const lateNight = (dates: Date[]) => dates.filter((d) => d.getHours() < 4).length

export const mostCommon = (items: string[]) => top(items, 1)[0]?.[0] ?? ''

export const busiestMonth = (dates: Date[]) =>
  mostCommon(dates.map((d) => d.toLocaleString('en', { month: 'long' })))

// A local calendar day as a whole number, so consecutive days differ by exactly 1 even across a DST change.
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5

export function busiestDay(dates: Date[]) {
  const counts = new Map<number, number>()
  for (const d of dates) counts.set(dayNumber(d), (counts.get(dayNumber(d)) ?? 0) + 1)
  const [best] = [...counts].sort(([a, x], [b, y]) => y - x || a - b)
  if (!best) return undefined
  const utc = new Date(best[0] * 864e5)
  return {
    day: new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate()),
    count: best[1],
  }
}

/** The longest run of consecutive days with an event, as its first day number and length; the earliest wins a tie. */
function longestRun(dates: Date[]) {
  const days = [...new Set(dates.map(dayNumber))].sort((a, b) => a - b)
  let best = { first: 0, length: 0 }
  let first = 0
  days.forEach((d, i) => {
    if (d - (days[i - 1] ?? NaN) !== 1) first = d
    if (d - first + 1 > best.length) best = { first, length: d - first + 1 }
  })
  return best
}

export const longestStreak = (dates: Date[]) => longestRun(dates).length

type Blocks = NonNullable<StatSlide['blocks']>

const lettered = (letters: string, indexOf: (d: Date) => number, dates: Date[]): Blocks =>
  [...letters].map((label, i) => ({ label, count: dates.filter((d) => indexOf(d) === i).length }))

export const monthBlocks = (dates: Date[]) => lettered('JFMAMJJASOND', (d) => d.getMonth(), dates)

export const weekdayBlocks = (dates: Date[]) =>
  lettered('MTWTFSS', (d) => (d.getDay() + 6) % 7, dates)

/** The longest streak's days (count 1) between 2 quiet days (count 0) on each side, labelled by day of month. */
export function streakBlocks(dates: Date[]): Blocks {
  const { first, length } = longestRun(dates)
  if (!length) return []
  return Array.from({ length: length + 4 }, (_, i) => ({
    label: String(new Date((first - 2 + i) * 864e5).getUTCDate()),
    count: i >= 2 && i < length + 2 ? 1 : 0,
  }))
}

// A busiest day of 2, or 2 days in a row, is not surprising enough to get its own slide.
const factMin = 3

export function funFacts(dates: Date[], unit: string): StatSlide[] {
  const busiest = busiestDay(dates)
  const streak = longestStreak(dates)
  const facts: StatSlide[] = []
  if (busiest && busiest.count >= factMin)
    facts.push({
      kind: 'stat',
      title: 'Busiest day',
      value: busiest.day.toLocaleDateString('en', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      }),
      detail: `${busiest.count} ${unit}`,
      lead: `Which day had the most ${unit}?`,
      blocks: weekdayBlocks(dates),
      fact: true,
    })
  if (streak >= factMin)
    facts.push({
      kind: 'stat',
      title: 'Longest streak',
      value: `${streak} days`,
      detail: `of ${unit} in a row`,
      lead: 'How many days in a row?',
      blocks: streakBlocks(dates),
      fact: true,
    })
  return facts
}
