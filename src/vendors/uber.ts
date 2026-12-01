import type { Slide, Vendor } from '../domain'
import { csv, currencyCode, num } from '../ingest/csv'
import { funFacts, lateNight, ranking } from '../ingest/stats'

type Row = Record<string, string>

const tripsFile = /rider_lifetime_trips[^/]*\.csv$/
const eatsFile = /eats_order_details[^/]*\.csv$/

// "2026-03-01 01:30:00" is the local wall-clock time with no zone. "T" without "Z" makes Date read it as local, so late-night is the hour the rider saw.
const parseLocal = (s = '') => new Date(s.replace(' ', 'T'))

// shortcut: callers pass the first row's currency, so a year with mixed currencies is summed and shown in that one; group the sums by currency if multi-currency accounts matter.
const money = (amount: number, currency?: string) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode(currency) }).format(
    amount,
  )

function rideSlides(rows: Row[], year: number): Slide[] {
  const rides = rows
    // The trips file also lists Eats deliveries (flow "UberEats"); those are not rides.
    .filter((r) => r.status === 'completed' && !/eats/i.test(`${r.flow} ${r.product_type_name}`))
    .map((r) =>
      Object.assign({}, r, {
        at: parseLocal(r.begintrip_timestamp_local || r.request_timestamp_local),
      }),
    )
    .filter((r) => r.at.getFullYear() === year)
  if (!rides.length) return []

  const fares = rides.reduce(
    (s, r) => s + num(r.original_fare_local || r.client_upfront_fare_local),
    0,
  )
  const cities = {
    ...ranking(
      'Top cities',
      rides.flatMap((r) => r.city_name || []),
      'rides',
    ),
    lead: 'Where did you ride the most?',
  }
  const miles = rides.reduce((s, r) => s + num(r.trip_distance_miles), 0)
  return [
    {
      kind: 'stat',
      title: 'Rides taken',
      value: rides.length,
      detail: `${money(fares, rides[0]?.currency_code)} in fares`,
      lead: "Let's count your rides.",
    },
    {
      kind: 'stat',
      title: 'Miles traveled',
      value: Math.round(miles),
      lead: 'How far did they take you?',
    },
    ...(cities.items.length ? [cities] : []),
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
}

function eatsSlides(rows: Row[], year: number): Slide[] {
  const completed = rows.filter(
    (r) =>
      r.Order_Status === 'completed' && parseLocal(r.Request_Time_Local).getFullYear() === year,
  )
  // One row per item; Order_Price repeats on each, so keep one row per order.
  const orders = [...new Map(completed.map((r) => [r.Order_UUID, r])).values()]
  if (!orders.length) return []
  const spent = orders.reduce((s, r) => s + num(r.Order_Price), 0)
  return [
    {
      kind: 'stat',
      title: 'Uber Eats orders',
      value: orders.length,
      detail: `${money(spent, orders[0]?.Currency)} on Eats`,
      lead: 'Now, your Uber Eats orders.',
    },
    ...funFacts(
      orders.map((r) => parseLocal(r.Request_Time_Local)),
      'orders',
    ),
  ]
}

export const uber: Vendor = {
  name: 'Uber',
  filePattern: /(rider_lifetime_trips|eats_order_details)[^/]*\.csv$/,
  how: 'Uber app → Account → Privacy → Download your data (or myprivacy.uber.com). Drop the ZIP, or Rider/rider_lifetime_trips-0.csv for rides and Eats/eats_order_details-0.csv for Eats (either or both).',
  wrap(files, year) {
    const rows = (file: RegExp) =>
      Object.entries(files).flatMap(([path, text]) => (file.test(path) ? csv(text) : []))
    return [...rideSlides(rows(tripsFile), year), ...eatsSlides(rows(eatsFile), year)]
  },
}
