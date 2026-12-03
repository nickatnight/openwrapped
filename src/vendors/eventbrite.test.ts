import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'

import { load } from '../ingest/load'
import { eventbrite } from './eventbrite'
import { headline } from './fixtures'

const order = (
  event_name: string,
  start_date: string,
  gross: string,
  venue = 'Harbor Hall',
  organizer = 'Tidewater Live',
) => ({
  event_data: { event_name, organizer, venue, start_date, end_date: start_date },
  gross,
  order_payments: gross === '0.00' ? [] : [{ card_type: 'visa', gross, last_four: '0000' }],
  email: 'sam@example.com',
  first_name: 'Sam',
  last_name: 'Rivera',
  ip_address: '192.0.2.1',
  order_addresses: [],
  order_profiles: [],
  pp_payer_email: '',
})

const orders = [
  order('Night Ferry Live', '2026-03-14 20:00:00', '45.10'),
  order('Night Ferry Live', '2026-03-14 20:00:00', '22.55'),
  order('Lantern Walk', '2026-03-21 18:30:00', '0.00', 'Old Town Square', 'City Lanterns'),
  order(
    'Salt &amp; Smoke Supper',
    '2026-06-02 19:00:00',
    '80.00',
    'The Long Table',
    'Salt &#38; Co',
  ),
  order('Harbor Lights Gala', '2025-12-31 21:00:00', '150.00'),
]

const wrap = (list: unknown[], year = 2026) =>
  eventbrite.wrap({ 'User profile/Orders.json': JSON.stringify(list) }, year).slides

test('eventbrite counts each event once and sums every order of the year', () => {
  const s = wrap(orders)
  expect(headline(s, 'Events')).toBe('3')
  expect(s.find((x) => x.title === 'Events')).toMatchObject({ detail: '1 free' })
  expect(headline(s, 'Spent on tickets')).toContain('147.65')
  expect(s.find((x) => x.title === 'Spent on tickets')).toMatchObject({
    format: { style: 'currency', currency: 'USD' },
    detail: 'Order totals, fees included',
  })
  expect(headline(s, 'Top venues')).toBe('Harbor Hall')
  expect(s.find((x) => x.title === 'Top venues')).toMatchObject({
    items: [
      { label: 'Harbor Hall', count: 1 },
      { label: 'Old Town Square', count: 1 },
      { label: 'The Long Table', count: 1 },
    ],
    unit: 'events',
  })
  expect(headline(s, 'Top organizers')).toBe('Tidewater Live')
  expect(headline(s, 'Busiest month')).toBe('March')
  expect(wrap(orders, 2020)).toEqual([])
})

test('eventbrite shows its slides in order, each with a lead, and charts events by month', () => {
  const s = wrap(orders)
  expect(s.map((x) => x.title)).toEqual([
    'Events',
    'Spent on tickets',
    'Top venues',
    'Top organizers',
    'Busiest month',
  ])
  expect(s.filter((x) => !x.lead).map((x) => x.title)).toEqual([])
  const month = s.find((x) => x.title === 'Busiest month')
  expect(month?.kind === 'stat' && month.blocks?.map((b) => b.count)).toEqual([
    0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 0, 0,
  ])
})

test('eventbrite decodes HTML entities in event, venue and organizer names', () => {
  const s = wrap([
    order(
      'Salt &amp; Smoke',
      '2026-06-02 19:00:00',
      '1.00',
      'Pier &#8470;9',
      'Q&amp;A &quot;Live&quot; &#x27;26',
    ),
  ])
  expect(headline(s, 'Top venues')).toBe('Pier №9')
  expect(headline(s, 'Top organizers')).toBe(`Q&A "Live" '26`)
  const sameShow = wrap([
    order('Salt &amp; Smoke', '2026-06-02 19:00:00', '1.00'),
    order('Salt & Smoke', '2026-06-02 19:00:00', '1.00'),
  ])
  expect(headline(sameShow, 'Events')).toBe('1')
  const left = 'Fish &chips; &#xFFFFFFF; &#xD800; &constructor; &toString;'
  const unknown = wrap([order('A', '2026-06-02 19:00:00', '1.00', left)])
  expect(headline(unknown, 'Top venues')).toBe(left)
})

test('a show is its name and start time: a matinee and an evening show, or two shows at one time, are separate events', () => {
  const s = wrap([
    order('Paper Moons', '2026-05-09 14:00:00', '20.00', 'Harbor Hall'),
    order('Paper Moons', '2026-05-09 20:00:00', '20.00', 'Harbor Hall'),
    order('Lumen Live', '2026-05-16 20:00:00', '30.00', 'Pier 9 Warehouse'),
    order('Night Ferry Live', '2026-05-16 20:00:00', '30.00', 'Old Town Square'),
  ])
  expect(headline(s, 'Events')).toBe('4')
  expect(s.find((x) => x.title === 'Top venues')).toMatchObject({
    items: [
      { label: 'Harbor Hall', count: 2 },
      { label: 'Pier 9 Warehouse', count: 1 },
      { label: 'Old Town Square', count: 1 },
    ],
  })
})

test.each([
  ['free order first', ['0.00', '12.00']],
  ['paid order first', ['12.00', '0.00']],
])('a show with one free and one paid order is a paid event, %s', (_, totals) => {
  const s = wrap(totals.map((gross) => order('Lantern Walk', '2026-03-21 18:30:00', gross)))
  expect(s.find((x) => x.title === 'Events')).toMatchObject({ value: 1 })
  expect(s.find((x) => x.title === 'Events')).not.toHaveProperty('detail')
  expect(headline(s, 'Spent on tickets')).toContain('12.00')
})

test('a year of free tickets leaves out the spending card and says every event was free', () => {
  const s = wrap([
    order('Lantern Walk', '2026-03-21 18:30:00', '0.00'),
    order('Tide Pool Tour', '2026-04-11 10:00:00', '0.00'),
  ])
  expect(s.map((x) => x.title)).not.toContain('Spent on tickets')
  expect(s.find((x) => x.title === 'Events')).toMatchObject({ value: 2, detail: '2 free' })
})

test('with no free events, the Events card has no detail', () => {
  const s = wrap([order('Night Ferry Live', '2026-03-14 20:00:00', '45.10')])
  expect(s.find((x) => x.title === 'Events')).not.toHaveProperty('detail')
})

test('eventbrite leaves out a ranking whose names are all empty', () => {
  const s = wrap([order('Online Talk', '2026-05-05 18:00:00', '10.00', '', '  ')])
  expect(s.map((x) => x.title)).not.toContain('Top venues')
  expect(s.map((x) => x.title)).not.toContain('Top organizers')
})

test('eventbrite adds the busiest day and longest streak once each reaches three events', () => {
  const s = wrap([
    order('Morning Swim', '2026-07-03 07:00:00', '5.00'),
    order('Market Tour', '2026-07-04 10:00:00', '5.00'),
    order('Film Night', '2026-07-04 20:00:00', '5.00'),
    order('Late Set', '2026-07-04 23:00:00', '5.00'),
    order('Brunch Club', '2026-07-05 11:00:00', '5.00'),
  ])
  expect(s.find((x) => x.title === 'Busiest day')).toMatchObject({
    value: 'Saturday, July 4',
    detail: '3 events',
  })
  expect(s.find((x) => x.title === 'Longest streak')).toMatchObject({ value: '3 days' })
})

test('eventbrite skips orders with no event data or an unreadable start date', () => {
  const s = wrap([
    order('Night Ferry Live', '2026-03-14 20:00:00', '45.10'),
    { gross: '99.00' },
    { event_data: 'Night Ferry Live', gross: '99.00' },
    order('Someday', 'soon', '99.00'),
    null,
  ])
  expect(headline(s, 'Events')).toBe('1')
  expect(headline(s, 'Spent on tickets')).toContain('45.10')
})

test.each([
  ['not JSON', 'Night Ferry Live, 2026'],
  ['not a list', '{"event_data": {}}'],
  ['a list of something else', '[{"name": "Night Ferry Live"}]'],
])('a file that is %s throws a readable message', (_, text) => {
  expect(() => eventbrite.wrap({ 'Orders.json': text }, 2026)).toThrow(
    "Orders.json isn't an Eventbrite order list.",
  )
})

test('an export with no orders has no activity', () => {
  expect(wrap([])).toEqual([])
})

test('only Orders.json is read out of the Eventbrite ZIP, and a loose one is read too', async () => {
  const file = (data: unknown) => strToU8(JSON.stringify(data))
  const zip = zipSync({
    'report.html': strToU8('<html></html>'),
    'User profile/Orders.json': file(orders),
    'User profile/Event attendance.json': file([{ event: 'Night Ferry Live' }]),
    'User profile/API Keys.json': file([{ key: 'invented' }]),
    'User profile/User addresses.json': file([{ city: 'Harbor' }]),
  })
  const zipped = await load([new File([zip], 'Eventbrite-export.zip')], [eventbrite])
  expect(zipped.map((l) => Object.keys(l.files))).toEqual([['User profile/Orders.json']])
  const loose = await load([new File([file(orders)], 'Orders.json')], [eventbrite])
  expect(loose.map((l) => Object.keys(l.files))).toEqual([['Orders.json']])
  const renamed = await load([new File([file(orders)], 'MyOrders.json')], [eventbrite])
  expect(renamed).toEqual([])
})

test('a loose export file the wrap does not need is never read, even dropped beside Orders.json', async () => {
  const keys = new File(['[{"key": "invented"}]'], 'API Keys.json')
  keys.arrayBuffer = () => Promise.reject(new Error('API Keys.json was read'))
  const loaded = await load([keys, new File([JSON.stringify(orders)], 'Orders.json')], [eventbrite])
  expect(loaded.map((l) => Object.keys(l.files))).toEqual([['Orders.json']])
})
