import type { RankingSlide } from '../domain'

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
