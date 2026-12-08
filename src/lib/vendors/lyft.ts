import Papa from 'papaparse'

import { money, num } from '@/lib/ingest/csv'
import { funFacts, lateNight, ranking } from '@/lib/ingest/stats'
import type { Parse, Slide } from '@/types/domain'

const ridesFile = /(^|\/)passenger_rides\.csv$/
const paymentsFile = /(^|\/)payments_from_user\.csv$/

function rowsOf(files: Record<string, string>, file: RegExp, columns: string[], name: string) {
  return Object.entries(files).flatMap(([path, text]) => {
    if (!file.test(path)) return []
    const { data, meta } = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
    })
    if (!columns.every((c) => meta.fields?.includes(c)))
      throw new Error(`${path.split('/').pop()} isn't Lyft's list of ${name}.`)
    return data
  })
}

const utc = (s = '') => new Date(s.replace(' UTC', 'Z').replace(' ', 'T'))

const stateAndZip = /^[A-Z]{2} \d{5}(-\d{4})?$/

// "<street>, <city>, <ST> <zip>, <country>", the country in any language. Airport and venue pickups end in other parts and are skipped.
function cityOf(address = '') {
  const parts = address.split(',').map((p) => p.trim())
  return stateAndZip.test(parts.at(-2) ?? '') ? (parts.at(-3) ?? '') : ''
}

export const wrap: Parse = (files, year) => {
  const rideRows = rowsOf(
    files,
    ridesFile,
    ['status', 'pickup_timestamp', 'pickup_address', 'dropoff_timestamp'],
    'rides',
  )
  const paymentRows = rowsOf(
    files,
    paymentsFile,
    ['created_at', 'amount', 'currency', 'payment_method'],
    'payments',
  )
  const rides = rideRows
    .filter((r) => r.status === 'finished')
    .map((r) => {
      const at = utc(r.pickup_timestamp)
      const minutes = (utc(r.dropoff_timestamp).getTime() - at.getTime()) / 6e4
      return {
        at,
        minutes: Number.isFinite(minutes) ? Math.max(0, minutes) : 0,
        city: cityOf(r.pickup_address),
      }
    })
    .filter((r) => r.at.getFullYear() === year)
  if (!rides.length) return { slides: [] }

  const cardChargesInYear = paymentRows.filter(
    (r) => r.payment_method === 'card' && utc(r.created_at).getFullYear() === year,
  )
  const paidByCard = cardChargesInYear.reduce((s, r) => s + num(r.amount), 0)
  const longest = rides.reduce((a, b) => (b.minutes > a.minutes ? b : a))
  const cities = {
    ...ranking(
      'Top cities',
      rides.flatMap((r) => r.city || []),
      'rides',
    ),
    lead: 'Where did you ride the most?',
  }
  const slides: Slide[] = [
    {
      kind: 'stat',
      title: 'Rides taken',
      value: rides.length,
      ...(cardChargesInYear.length > 0 && {
        detail: `${money(paidByCard, cardChargesInYear[0]?.currency)} paid to Lyft`,
      }),
      lead: "Let's count your rides.",
    },
    {
      kind: 'stat',
      title: 'Time in a Lyft',
      value: rides.reduce((s, r) => s + r.minutes, 0) / 60,
      format: { style: 'unit', unit: 'hour', unitDisplay: 'long', maximumFractionDigits: 1 },
      detail: 'From pickup to drop-off',
      lead: 'How long were you riding?',
    },
    ...(cities.items.length ? [cities] : []),
    {
      kind: 'stat',
      title: 'Longest ride',
      value: Math.round(longest.minutes),
      format: { style: 'unit', unit: 'minute', unitDisplay: 'long' },
      detail: longest.at.toLocaleDateString('en', { month: 'long', day: 'numeric' }),
      lead: 'And your longest ride?',
    },
    {
      kind: 'stat',
      title: 'Late-night rides',
      value: lateNight(rides.map((r) => r.at)),
      detail: 'Started between midnight and 4am',
      lead: 'Any rides after midnight?',
      funFact: true,
    },
    ...funFacts(
      rides.map((r) => r.at),
      'rides',
    ),
  ]
  return { slides }
}
