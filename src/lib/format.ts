import type { RankingSlide, StatSlide } from '@/types/domain'

// The same grouping formatStat gives the big number on the card.
export const grouped = new Intl.NumberFormat().format

export function formatStat(slide: StatSlide, progress = 1, locale?: string): string {
  if (typeof slide.value === 'string') return slide.value
  const final = new Intl.NumberFormat(locale, slide.format)
  if (progress >= 1) return final.format(slide.value)
  const digits =
    final.formatToParts(slide.value).find((p) => p.type === 'fraction')?.value.length ?? 0
  const counting = new Intl.NumberFormat(locale, {
    ...slide.format,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return counting.format(slide.value * Math.max(0, progress))
}

export const topLabel = (slide: RankingSlide) => slide.items[0]?.label ?? ''

export const rankingLines = (slide: RankingSlide) =>
  slide.items.map(({ label, count }, i) => `${i + 1}. ${label} (${count} ${slide.unit})`)
