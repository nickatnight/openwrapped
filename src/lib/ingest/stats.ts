import type { RankingSlide, StatSlide } from '@/types/domain'

function tally(items: string[]) {
  const counts = new Map<string, number>()
  for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1)
  return counts
}

const largest = (counts: ReadonlyMap<string, number>, n: number): [string, number][] =>
  [...counts].sort((a, b) => b[1] - a[1]).slice(0, n)

export const top = (items: string[], n = 5) => largest(tally(items), n)

export const rankingOf = (
  title: string,
  counts: ReadonlyMap<string, number>,
  unit: string,
): RankingSlide => ({
  kind: 'ranking',
  title,
  items: largest(counts, 5).map(([label, count]) => ({ label, count })),
  unit,
})

export const ranking = (title: string, items: string[], unit: string) =>
  rankingOf(title, tally(items), unit)

export const lateNight = (dates: Date[]) => dates.filter((d) => d.getHours() < 4).length

export const mostCommon = (items: string[]) => top(items, 1)[0]?.[0] ?? ''

export function busiestMonth(dates: Date[]) {
  if (!dates.length) return ''
  const month = monthBlocks(dates).findIndex((b) => b.highlight)
  return new Date(2000, month).toLocaleString('en', { month: 'long' })
}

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

/** Flags the one column a chart lights: `preferred` if it ties for the peak, else the earliest peak. */
function highlightPeak(blocks: Blocks, preferred?: number): Blocks {
  const peak = Math.max(...blocks.map((b) => b.count))
  const lit =
    preferred !== undefined && blocks[preferred]?.count === peak
      ? preferred
      : blocks.findIndex((b) => b.count === peak)
  return blocks.map((b, i) => (i === lit ? { ...b, highlight: true } : b))
}

export const monthBlocks = (dates: Date[]) =>
  highlightPeak(lettered('JFMAMJJASOND', (d) => d.getMonth(), dates))

const weekdayLetters = 'MTWTFSS'
const weekdayOf = (d: Date) => (d.getDay() + 6) % 7

export const weekdayBlocks = (dates: Date[], busiestDate?: Date) =>
  highlightPeak(lettered(weekdayLetters, weekdayOf, dates), busiestDate && weekdayOf(busiestDate))

const streakShown = 28

export function streakBlocks(dates: Date[]): Blocks {
  const { first, length } = longestRun(dates)
  if (!length) return []
  const shown = Math.min(length, streakShown)
  const quietBefore = shown < length ? 0 : 2
  const start = first + length - shown - quietBefore
  return Array.from({ length: quietBefore + shown + 2 }, (_, i) => ({
    label: weekdayLetters[(new Date((start + i) * 864e5).getUTCDay() + 6) % 7] ?? '',
    count: i >= quietBefore && i < quietBefore + shown ? 1 : 0,
  }))
}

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
      blocks: weekdayBlocks(dates, busiest.day),
      funFact: true,
    })
  if (streak >= factMin)
    facts.push({
      kind: 'stat',
      title: 'Longest streak',
      value: `${streak} days`,
      detail: `of ${unit} in a row`,
      lead: 'How many days in a row?',
      blocks: streakBlocks(dates),
      funFact: true,
    })
  return facts
}
