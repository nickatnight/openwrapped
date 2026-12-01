import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { headline, uberEats, uberEatsCsv, uberTrips, uberTripsCsv } from './fixtures'
import { uber } from './uber'

const detail = (s: Slide[], t: string) => {
  const x = s.find((slide) => slide.title === t)
  return x?.kind === 'stat' ? x.detail : undefined
}

test('uber counts completed rides in the year from the lifetime trips file', () => {
  const s = uber.wrap({ 'Uber Data/Rider/rider_lifetime_trips-0.csv': uberTripsCsv }, 2026)
  expect(s.map((slide) => slide.title)).toEqual([
    'Rides taken',
    'Miles traveled',
    'Top cities',
    'Late-night rides',
  ])
  expect(headline(s, 'Rides taken')).toBe('3')
  expect(detail(s, 'Rides taken')).toMatch(/47\.50 in fares/)
  expect(headline(s, 'Miles traveled')).toBe('10')
  expect(headline(s, 'Top cities')).toBe('San Francisco')
  expect(headline(s, 'Late-night rides')).toBe('1')
})

test('uber counts completed Eats orders once each from the order details file', () => {
  const s = uber.wrap({ 'Uber Data/Eats/eats_order_details-0.csv': uberEatsCsv }, 2026)
  expect(s.map((slide) => slide.title)).toEqual(['Uber Eats orders'])
  expect(headline(s, 'Uber Eats orders')).toBe('2')
  expect(detail(s, 'Uber Eats orders')).toContain('45.50')
})

test('uber shows rides and Eats orders when given both files', () => {
  const s = uber.wrap(
    { 'rider_lifetime_trips-0.csv': uberTripsCsv, 'eats_order_details-0.csv': uberEatsCsv },
    2026,
  )
  expect(s.map((slide) => slide.title)).toEqual([
    'Rides taken',
    'Miles traveled',
    'Top cities',
    'Late-night rides',
    'Uber Eats orders',
  ])
  expect(headline(s, 'Rides taken')).toBe('3')
  expect(headline(s, 'Uber Eats orders')).toBe('2')
})

test('uber returns no slides for a year without rides', () => {
  expect(uber.wrap({ 'rider_lifetime_trips-0.csv': uberTripsCsv }, 2020)).toEqual([])
})

test('uber rejects a malformed currency code inside wrap', () => {
  const bad = uberTrips([
    {
      status: 'completed',
      begintrip_timestamp_local: '2026-03-01 02:05:00',
      original_fare_local: '20.00',
      currency_code: '$',
    },
  ])
  expect(() => uber.wrap({ 'rider_lifetime_trips-0.csv': bad }, 2026)).toThrow(/\$/)
})

test('uber keeps a city name that contains a comma', () => {
  const trips = uberTrips([
    {
      city_name: 'Washington, DC',
      status: 'completed',
      begintrip_timestamp_local: '2026-03-01 12:00:00',
      currency_code: 'USD',
    },
  ])
  expect(headline(uber.wrap({ 'rider_lifetime_trips-0.csv': trips }, 2026), 'Top cities')).toBe(
    'Washington, DC',
  )
})

test('uber reads ride times as the local wall-clock time, west of UTC too', () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    // Without this the test would pass even if the zone switch had no effect.
    expect(new Date('2026-01-01T00:00:00Z').getHours()).not.toBe(0)
    expect(
      headline(uber.wrap({ 'rider_lifetime_trips-0.csv': uberTripsCsv }, 2026), 'Late-night rides'),
    ).toBe('1')

    const newYear = uberTrips([
      {
        status: 'completed',
        begintrip_timestamp_local: '2026-01-01 00:30:00',
        currency_code: 'USD',
      },
      {
        status: 'completed',
        begintrip_timestamp_local: '2025-12-31 23:30:00',
        currency_code: 'USD',
      },
    ])
    const s = uber.wrap({ 'rider_lifetime_trips-0.csv': newYear }, 2026)
    expect(headline(s, 'Rides taken')).toBe('1')
    expect(headline(s, 'Late-night rides')).toBe('1')
  } finally {
    process.env.TZ = tz
  }
})

test('uber reads every part of a split export', () => {
  const ride = {
    status: 'completed',
    begintrip_timestamp_local: '2026-03-01 12:00:00',
    currency_code: 'USD',
  }
  const item = {
    Request_Time_Local: '2026-02-10 19:00:00',
    Order_Status: 'completed',
    Order_Price: '30.00',
    Currency: 'USD',
    Order_UUID: 'order-a',
  }
  const s = uber.wrap(
    {
      'rider_lifetime_trips-0.csv': uberTrips([ride]),
      'rider_lifetime_trips-1.csv': uberTrips([ride, ride]),
      'eats_order_details-0.csv': uberEats([{ ...item, Item_Name: 'Burrito' }]),
      'eats_order_details-1.csv': uberEats([{ ...item, Item_Name: 'Tacos' }]),
    },
    2026,
  )
  expect(headline(s, 'Rides taken')).toBe('3')
  expect(headline(s, 'Uber Eats orders')).toBe('1')
  expect(detail(s, 'Uber Eats orders')).toContain('30.00')
})

test('uber drops rows with unreadable times and counts unreadable numbers as zero', () => {
  const trips = uberTrips([
    {
      status: 'completed',
      begintrip_timestamp_local: 'n/a',
      request_timestamp_local: 'n/a',
      trip_distance_miles: '5',
      original_fare_local: '10.00',
      currency_code: 'USD',
    },
    {
      status: 'completed',
      begintrip_timestamp_local: '2026-03-01 12:00:00',
      trip_distance_miles: 'abc',
      original_fare_local: 'abc',
      currency_code: 'USD',
    },
  ])
  const eats = uberEats([
    {
      Request_Time_Local: 'n/a',
      Order_Status: 'completed',
      Order_Price: '10.00',
      Currency: 'USD',
      Order_UUID: 'order-a',
    },
    {
      Request_Time_Local: '2026-02-10 19:00:00',
      Order_Status: 'completed',
      Order_Price: '',
      Currency: 'USD',
      Order_UUID: 'order-b',
    },
  ])
  const s = uber.wrap(
    { 'rider_lifetime_trips-0.csv': trips, 'eats_order_details-0.csv': eats },
    2026,
  )
  expect(headline(s, 'Rides taken')).toBe('1')
  expect(headline(s, 'Miles traveled')).toBe('0')
  expect(detail(s, 'Rides taken')).toContain('0.00')
  expect(headline(s, 'Uber Eats orders')).toBe('1')
  expect(detail(s, 'Uber Eats orders')).toContain('0.00')
})

test('uber shows Eats spend in the order currency and rejects a malformed one', () => {
  const order = {
    Request_Time_Local: '2026-02-10 19:00:00',
    Order_Status: 'completed',
    Order_Price: '30.00',
    Order_UUID: 'order-a',
  }
  const euros = uber.wrap(
    { 'eats_order_details-0.csv': uberEats([{ ...order, Currency: 'EUR' }]) },
    2026,
  )
  expect(detail(euros, 'Uber Eats orders')).toMatch(/€|EUR/)
  expect(() =>
    uber.wrap({ 'eats_order_details-0.csv': uberEats([{ ...order, Currency: '$' }]) }, 2026),
  ).toThrow(/\$/)
})

test('the Uber export steps name the ZIP and both CSVs', () => {
  expect(uber.how).toMatch(/ZIP/)
  expect(uber.how).toContain('Rider/rider_lifetime_trips-0.csv')
  expect(uber.how).toContain('Eats/eats_order_details-0.csv')
})
