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

export function longestStreak(dates: Date[]) {
  const days = [...new Set(dates.map(dayNumber))].sort((a, b) => a - b)
  let best = 0
  let run = 0
  days.forEach((d, i) => {
    run = d - (days[i - 1] ?? NaN) === 1 ? run + 1 : 1
    best = Math.max(best, run)
  })
  return best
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
      fact: true,
    })
  if (streak >= factMin)
    facts.push({
      kind: 'stat',
      title: 'Longest streak',
      value: `${streak} days`,
      detail: `of ${unit} in a row`,
      fact: true,
    })
  return facts
}
