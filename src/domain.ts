// Only currencyCode() in ingest/csv.ts makes one, so a slide's currency can't throw when it renders.
export type CurrencyCode = string & { readonly brand: 'CurrencyCode' }
export type StatFormat = Omit<Intl.NumberFormatOptions, 'currency'> & { currency?: CurrencyCode }
export type StatSlide = {
  kind: 'stat'
  title: string
  value: number | string
  format?: StatFormat
  detail?: string
  lead?: string
  blocks?: { label: string; count: number; highlight?: true }[]
  funFact?: true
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

export type ProfileWrap = { name: string; slides: Slide[] }

export type Vendor = {
  name: string
  filePattern: RegExp
  guide: `how-to/${string}/`
  /**
   * Throws a readable message on a malformed export; the page shows it on this vendor's section.
   * `profiles` is one wrap per profile with activity in the year, most-watched first,
   * set only when there are 2 or more.
   */
  wrap: (
    files: Record<string, string>,
    year: number,
  ) => { slides: Slide[]; profiles?: ProfileWrap[] }
}

// shortcut: only 2026 is wrapped, add a year picker when other years are wanted.
export const year = 2026
