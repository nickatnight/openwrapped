import { afterEach, expect, test } from 'vitest'

import type { Slide } from '@/types/domain'

import {
  headline,
  lyftCharge,
  lyftPayments,
  lyftPaymentsCsv,
  lyftRide,
  lyftRides,
  lyftRidesCsv,
  lyftUnfinishedCsv,
} from './fixtures'
import * as lyft from './lyft'

const tz = process.env.TZ
afterEach(() => {
  if (tz === undefined) delete process.env.TZ
  else process.env.TZ = tz
})

const both = { 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': lyftPaymentsCsv }
const slide = (s: Slide[], title: string) => s.find((x) => x.title === title)
const detail = (s: Slide[], title: string) => {
  const x = slide(s, title)
  return x?.kind === 'stat' ? x.detail : undefined
}
const usd = (n: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(n)
const inUnits = (unit: string, n: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
    maximumFractionDigits: 1,
  }).format(n)
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

const minutesOfEachRide = [24, 30, 45, 12, 20]
const cardChargesBeforeNewYearsEve = [18.4, 21.15, 31.7]
const cardChargeAt0600UtcOnNewYearsDay = 12

function inLosAngeles() {
  process.env.TZ = 'America/Los_Angeles'
  const zoneSwitched = new Date('2026-01-01T00:00:00Z').getHours() !== 0
  expect(zoneSwitched).toBe(true)
}

test('lyft makes the ride slides from the rides and payments files', () => {
  const s = lyft.wrap(both, 2026).slides
  expect(s.map((x) => x.title)).toEqual([
    'Rides taken',
    'Time in a Lyft',
    'Top cities',
    'Longest ride',
    'Late-night rides',
  ])
  expect(headline(s, 'Rides taken')).toBe(String(minutesOfEachRide.length))
  const allCardCharges = [...cardChargesBeforeNewYearsEve, cardChargeAt0600UtcOnNewYearsDay]
  expect(detail(s, 'Rides taken')).toBe(`${usd(sum(allCardCharges))} paid to Lyft`)
  expect(headline(s, 'Time in a Lyft')).toBe(inUnits('hour', sum(minutesOfEachRide) / 60))
  expect(headline(s, 'Longest ride')).toBe(inUnits('minute', Math.max(...minutesOfEachRide)))
  expect(detail(s, 'Longest ride')).toBe('June 2')
})

test('lyft reads cities only from addresses ending in a state, ZIP code and country, so an airport pickup or a ZIP-less address counts for none', () => {
  const s = lyft.wrap({ 'passenger_rides.csv': lyftRidesCsv }, 2026).slides
  expect(slide(s, 'Top cities')).toMatchObject({
    items: [
      { label: 'Riverton', count: 2 },
      { label: 'Fairview', count: 1 },
    ],
  })
})

test('lyft reads the city before the ZIP code whatever language the country is in, and skips an address with a venue part after the country', () => {
  const rides = lyftRides(
    [
      '3 Oak Ave, Lakemont, CA 94200, Stany Zjednoczone',
      '1 Terminal Rd, Riverton, CA 94000, US, Terminal 9 Curbside',
    ].map((address) => lyftRide('2026-03-01 12:00:00 UTC', '2026-03-01 12:10:00 UTC', address)),
  )
  const s = lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides
  expect(slide(s, 'Top cities')).toMatchObject({ items: [{ label: 'Lakemont', count: 1 }] })
})

test('lyft counts a finished ride with no drop-off time, or one before its pickup, as zero minutes', () => {
  const rides = lyftRides([
    lyftRide('2026-03-01 12:00:00 UTC', '', '1 Pier Rd, Riverton, CA 94000, US'),
    lyftRide(
      '2026-03-02 12:00:00 UTC',
      '2026-03-02 11:00:00 UTC',
      '1 Pier Rd, Riverton, CA 94000, US',
    ),
  ])
  const s = lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides
  expect(headline(s, 'Rides taken')).toBe('2')
  expect(headline(s, 'Time in a Lyft')).toBe(inUnits('hour', 0))
  expect(headline(s, 'Longest ride')).toBe(inUnits('minute', 0))
})

test('lyft drops Top cities when no pickup address has a state and ZIP code', () => {
  const rides = lyftRides([
    lyftRide('2026-03-01 12:00:00 UTC', '2026-03-01 12:10:00 UTC', 'Riverton Airport, Zone C2'),
  ])
  const s = lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides
  expect(slide(s, 'Top cities')).toBeUndefined()
  expect(headline(s, 'Rides taken')).toBe('1')
})

test('lyft leaves out canceled and lapsed rides', () => {
  expect(lyft.wrap({ 'passenger_rides.csv': lyftUnfinishedCsv }, 2026).slides).toEqual([])
})

test('lyft returns no slides for a year without rides', () => {
  expect(lyft.wrap(both, 2020).slides).toEqual([])
})

test('lyft gives no money line when only the rides file is dropped', () => {
  const s = lyft.wrap({ 'passenger_rides.csv': lyftRidesCsv }, 2026).slides
  expect(headline(s, 'Rides taken')).toBe('5')
  expect(slide(s, 'Rides taken')).not.toHaveProperty('detail')
})

test('lyft gives no money line when the payments file has no card charge in the year', () => {
  const payments = lyftPayments([
    { ...lyftCharge('2026-03-14 08:30:00 UTC', '4.00', 'coupon'), currency: 'EUR' },
    { ...lyftCharge('2025-03-14 08:30:00 UTC', '10.00'), currency: 'EUR' },
  ])
  const s = lyft.wrap(
    { 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': payments },
    2026,
  ).slides
  expect(slide(s, 'Rides taken')).not.toHaveProperty('detail')
})

test('lyft makes no slides from the payments file alone', () => {
  expect(lyft.wrap({ 'payments_from_user.csv': lyftPaymentsCsv }, 2026).slides).toEqual([])
})

test('lyft counts card charges only, not coupons', () => {
  const payments = lyftPayments([
    lyftCharge('2026-03-14 08:30:00 UTC', '10.00'),
    lyftCharge('2026-03-14 08:31:00 UTC', '4.00', 'coupon'),
  ])
  const s = lyft.wrap(
    { 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': payments },
    2026,
  ).slides
  expect(detail(s, 'Rides taken')).toBe(`${usd(10)} paid to Lyft`)
})

test("in Los Angeles, the ride at 05:30 UTC and the charge at 06:00 UTC on New Year's Day fall in the year before", () => {
  inLosAngeles()
  const s = lyft.wrap(both, 2026).slides
  expect(headline(s, 'Rides taken')).toBe(String(minutesOfEachRide.length - 1))
  expect(detail(s, 'Rides taken')).toBe(`${usd(sum(cardChargesBeforeNewYearsEve))} paid to Lyft`)
})

test('the pickup at 09:30 UTC on June 2 is late-night in Los Angeles, at 2:30am, and not in UTC', () => {
  expect(headline(lyft.wrap(both, 2026).slides, 'Late-night rides')).toBe('0')
  inLosAngeles()
  expect(headline(lyft.wrap(both, 2026).slides, 'Late-night rides')).toBe('1')
})

test('lyft rejects a rides file without the rides columns', () => {
  expect(() => lyft.wrap({ 'passenger_rides.csv': 'name,date\nSam,2026-01-01\n' }, 2026)).toThrow(
    "passenger_rides.csv isn't Lyft's list of rides.",
  )
  expect(() => lyft.wrap({ 'passenger_rides.csv': '' }, 2026)).toThrow(/passenger_rides\.csv/)
})

test.each(['status', 'pickup_timestamp', 'pickup_address', 'dropoff_timestamp'])(
  'lyft rejects a rides file whose %s column is renamed',
  (column) => {
    const rides = lyftRidesCsv.replace(column, `${column}_renamed`)
    expect(() => lyft.wrap({ 'passenger_rides.csv': rides }, 2026)).toThrow(
      "passenger_rides.csv isn't Lyft's list of rides.",
    )
  },
)

test.each(['created_at', 'amount', 'currency', 'payment_method'])(
  'lyft rejects a payments file whose %s column is renamed',
  (column) => {
    const payments = lyftPaymentsCsv.replace(column, `${column}_renamed`)
    expect(() =>
      lyft.wrap({ 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': payments }, 2026),
    ).toThrow("payments_from_user.csv isn't Lyft's list of payments.")
  },
)

test('lyft rejects a payments file without the payments columns', () => {
  expect(() =>
    lyft.wrap(
      { 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': 'name\nSam\n' },
      2026,
    ),
  ).toThrow("payments_from_user.csv isn't Lyft's list of payments.")
})

test('lyft rejects a malformed currency code', () => {
  const payments = lyftPayments([{ ...lyftCharge('2026-03-14 08:30:00 UTC', '10'), currency: '$' }])
  expect(() =>
    lyft.wrap({ 'passenger_rides.csv': lyftRidesCsv, 'payments_from_user.csv': payments }, 2026),
  ).toThrow(/\$/)
})

test('Longest ride gives the local date: the pickup at 06:30 UTC on June 3 is on June 2 in Los Angeles', () => {
  const rides = lyftRides([
    lyftRide(
      '2026-06-03 06:30:00 UTC',
      '2026-06-03 07:30:00 UTC',
      '1 Pier Rd, Riverton, CA 94000, US',
    ),
  ])
  expect(detail(lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides, 'Longest ride')).toBe(
    'June 3',
  )
  inLosAngeles()
  expect(detail(lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides, 'Longest ride')).toBe(
    'June 2',
  )
})

test('lyft adds a busiest day once three rides share one', () => {
  const rides = lyftRides(
    ['08:00', '12:00', '18:00'].map((t) =>
      lyftRide(
        `2026-05-16 ${t}:00 UTC`,
        `2026-05-16 ${t}:30 UTC`,
        '1 Pier Rd, Riverton, CA 94000, US',
      ),
    ),
  )
  expect(
    slide(lyft.wrap({ 'passenger_rides.csv': rides }, 2026).slides, 'Busiest day'),
  ).toMatchObject({ value: 'Saturday, May 16', detail: '3 rides', funFact: true })
})

test('every Lyft slide opens with a lead line', () => {
  const s = lyft.wrap(both, 2026).slides
  expect(s.filter((x) => !x.lead).map((x) => x.title)).toEqual([])
})
