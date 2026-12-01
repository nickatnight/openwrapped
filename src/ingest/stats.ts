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

// A longer streak shows its last 28 days so the squares stay readable; the slide's value still gives its length.
const streakShown = 28

export function streakBlocks(dates: Date[]): Blocks {
  const { first, length } = longestRun(dates)
  if (!length) return []
  const shown = Math.min(length, streakShown)
  const quietBefore = shown < length ? 0 : 2
  const start = first + length - shown - quietBefore
  return Array.from({ length: quietBefore + shown + 2 }, (_, i) => ({
    label: String(new Date((start + i) * 864e5).getUTCDate()),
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
      blocks: weekdayBlocks(dates),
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
