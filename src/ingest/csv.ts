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
