// Every fixture row is synthetic. Uber's fixtures use the real export's header lines. Never commit real export rows.
import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'

import { load } from '@/lib/ingest/load'

import { uber, vendors } from '.'
import { headline, netflixCsv } from './fixtures'
import * as netflix from './netflix'

test('netflix', () => {
  const s = netflix.wrap({ 'ViewingActivity.csv': netflixCsv }, 2026).slides
  expect(headline(s, 'Hours watched')).toBe('2')
  expect(headline(s, 'Top shows')).toBe('Stranger Things')
  expect(headline(s, 'Late-night sessions')).toBe('1')
  expect(headline(s, 'Favorite device')).toBe('Apple TV')
  expect(netflix.wrap({ 'ViewingActivity.csv': netflixCsv }, 2020).slides).toEqual([])
})

test('every Netflix slide opens with a lead line', () => {
  const s = netflix.wrap({ 'ViewingActivity.csv': netflixCsv }, 2026).slides
  expect(s.filter((slide) => !slide.lead).map((slide) => slide.title)).toEqual([])
})

test('netflix marks late-night as a fun fact and adds a streak of 3 viewing days', () => {
  const facts = (csv: string) =>
    netflix
      .wrap({ 'ViewingActivity.csv': csv }, 2026)
      .slides.filter((s) => s.kind === 'stat' && s.funFact)
      .map((s) => s.title)
  expect(facts(netflixCsv)).toEqual(['Late-night sessions'])
  const day4 = 'Sam,2026-03-03 20:00:00,00:30:00,,Dark: Season 1: Secrets,,iPhone,,,US'
  expect(facts(`${netflixCsv}${day4}\n`)).toEqual(['Late-night sessions', 'Longest streak'])
})

test('load picks vendor files out of a zip and accepts loose files', async () => {
  const zip = zipSync({
    'netflix-report/CONTENT_INTERACTION/ViewingActivity.csv': strToU8(netflixCsv),
    'netflix-report/README.txt': strToU8('ignore me'),
  })
  const loaded = await load(
    [new File([zip], 'netflix.zip'), new File(['x'], 'rider_lifetime_trips-0.csv')],
    vendors,
  )
  expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files)])).toEqual([
    ['Netflix', ['netflix-report/CONTENT_INTERACTION/ViewingActivity.csv']],
    ['Uber', ['rider_lifetime_trips-0.csv']],
  ])
  expect(await load([new File(['x'], 'random.txt')], vendors)).toEqual([])
})

test('load reads a ZIP whose extension is upper case', async () => {
  const zip = zipSync({ 'netflix-report/ViewingActivity.csv': strToU8(netflixCsv) })
  const loaded = await load([new File([zip], 'NETFLIX.ZIP')], vendors)
  expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files)])).toEqual([
    ['Netflix', ['netflix-report/ViewingActivity.csv']],
  ])
})

test('load never reads a loose file no source wants, even dropped beside one it does', async () => {
  const keys = new File(['[{"key": "invented"}]'], 'API Keys.json')
  const read = () => {
    throw new Error('API Keys.json was read')
  }
  for (const method of ['arrayBuffer', 'text', 'bytes', 'stream', 'slice']) {
    Object.defineProperty(keys, method, { value: read })
  }
  const loaded = await load([keys, new File(['[]'], 'Orders.json')], vendors)
  expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files)])).toEqual([
    ['Eventbrite', ['Orders.json']],
  ])
})

test('load takes only the rides and Eats files out of an Uber export ZIP', async () => {
  const zip = zipSync({
    'Uber Data/Rider/rider_lifetime_trips-0.csv': strToU8('x'),
    'Uber Data/Rider/rider_lifetime_trips-1.csv': strToU8('x'),
    'Uber Data/Rider/rider_app_analytics-0.csv': strToU8('x'),
    'Uber Data/Rider/rider_lifetime_ratings_received-0.csv': strToU8('x'),
    'Uber Data/Eats/eats_order_details-0.csv': strToU8('x'),
    'Uber Data/Account and Profile/payment_methods-0.csv': strToU8('x'),
    'Uber Data/Account and Profile/rider_eater_saved_locations.csv': strToU8('x'),
    'Uber Data/readme.html': strToU8('x'),
  })
  const loaded = await load([new File([zip], 'Uber Data Request 0000.zip')], vendors)
  expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files).sort()])).toEqual([
    [
      'Uber',
      [
        'Uber Data/Eats/eats_order_details-0.csv',
        'Uber Data/Rider/rider_lifetime_trips-0.csv',
        'Uber Data/Rider/rider_lifetime_trips-1.csv',
      ],
    ],
  ])
})

test('load accepts either Uber CSV on its own', async () => {
  for (const name of ['rider_lifetime_trips-0.csv', 'eats_order_details-0.csv']) {
    const loaded = await load([new File(['x'], name)], vendors)
    expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files)])).toEqual([['Uber', [name]]])
  }
})

test('load only matches the vendors it is given', async () => {
  const loaded = await load(
    [new File([netflixCsv], 'ViewingActivity.csv'), new File(['x'], 'rider_lifetime_trips-0.csv')],
    [uber],
  )
  expect(loaded.map((l) => l.vendor.name)).toEqual(['Uber'])
})

test('load takes only the rides and payments files out of a Lyft export ZIP', async () => {
  const names = [
    'GetStarted.html',
    'charge_accounts.csv',
    'logon_details.csv',
    'lyft_bike_scooters.csv',
    'passenger_rides.csv',
    'payments_from_user.csv',
    'phone_calls.csv',
    'sms_messages.csv',
    'user_profile.csv',
    'user_ratings.csv',
    'user_shortcuts.csv',
  ]
  const zip = zipSync(Object.fromEntries(names.map((name) => [name, strToU8('x')])))
  const loaded = await load([new File([zip], 'lyft_data.zip')], vendors)
  expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files).sort()])).toEqual([
    ['Lyft', ['passenger_rides.csv', 'payments_from_user.csv']],
  ])
})

test('load accepts either Lyft CSV on its own', async () => {
  for (const name of ['passenger_rides.csv', 'payments_from_user.csv']) {
    const loaded = await load([new File(['x'], name)], vendors)
    expect(loaded.map((l) => [l.vendor.name, Object.keys(l.files)])).toEqual([['Lyft', [name]]])
  }
})

test('load leaves out a renamed Lyft CSV', async () => {
  expect(await load([new File(['x'], 'my_passenger_rides.csv')], vendors)).toEqual([])
})
