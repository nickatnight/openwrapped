import Papa from 'papaparse'

import type { CurrencyCode } from '@/types/domain'

export const csv = (text: string) =>
  Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true }).data

export const num = (s?: string) => parseFloat((s ?? '').replace(/[^\d.-]/g, '')) || 0

const isCurrencyCode = (s: string): s is CurrencyCode => /^[A-Za-z]{3}$/.test(s)

export function currencyCode(s?: string): CurrencyCode {
  const code = s || 'USD'
  if (!isCurrencyCode(code)) throw new Error(`"${code}" isn't a currency code.`)
  return code
}

// shortcut: callers pass the first row's currency, so a year with mixed currencies is summed and shown in that one; group the sums by currency if multi-currency accounts matter.
export const money = (amount: number, currency?: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode(currency) }).format(
    amount,
  )
