// Only currencyCode() in ingest/csv.ts makes one, so a slide's currency can't throw when it renders.
export type CurrencyCode = string & { readonly brand: 'CurrencyCode' }
export type StatFormat = Omit<Intl.NumberFormatOptions, 'currency'> & { currency?: CurrencyCode }
export type StatSlide = {
  kind: 'stat'
  title: string
  value: number | string
  format?: StatFormat
  detail?: string
  /** A friendly line shown alone before the value is revealed. */
  lead?: string
  /** Data for a small block chart under a fun fact: months, weekdays, or the days around a streak. */
  blocks?: { label: string; count: number }[]
  /** A surprising one-off rather than a total; the video gives it its own look. */
  fact?: true
}
export type RankingSlide = {
  kind: 'ranking'
  title: string
  items: { label: string; count: number }[]
  unit: string
  lead?: string
}
export type Slide = StatSlide | RankingSlide

// Call handlers as map[kind](item) with kind passed separately, so TypeScript pairs them without a cast.
export type ByKind<U extends { kind: string }> = { [K in U['kind']]: Extract<U, { kind: K }> }

export type Vendor = {
  name: string
  filePattern: RegExp
  how: string
  /** Throws a readable message on a malformed export; the page shows it on this vendor's section. */
  wrap: (files: Record<string, string>, year: number) => Slide[]
}

// shortcut: only 2026 is wrapped, add a year picker when other years are wanted.
export const year = 2026
