import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'

import { load } from '@/lib/ingest/load'

import { doordash as vendor } from '.'
import * as doordash from './doordash'
import { headline } from './fixtures'

const orders = `"ITEM","CATEGORY","STORE_NAME","UNIT_PRICE","QUANTITY","SUBTOTAL","CREATED_AT","DELIVERY_TIME","DELIVERY_ADDRESS"
"Burrito","Mains","Taco Spot","10.00","2","20.00","2026-03-01 02:10:00","2026-03-01 02:45:00","A"
"Chips","Sides","Taco Spot","3.50","1","3.50","2026-03-01 02:10:00","2026-03-01 02:45:00","A"
"Burrito","Mains","Taco Spot","10.00","1","10.00","2026-03-15 19:00:00","2026-03-15 19:30:00","A"
"Pho","Soups","Pho House","14.25","1","14.25","2026-04-02 20:00:00","2026-04-02 20:40:00","A"
"Pizza","Mains","Old Slice","20.00","1","20.00","2025-12-31 23:00:00","2025-12-31 23:40:00","A"
`

test('doordash', () => {
  const s = doordash.wrap({ 'consumer_order_details.csv': orders }, 2026).slides
  expect(headline(s, 'Orders placed')).toBe('3')
  expect(s.find((x) => x.title === 'Orders placed')).toMatchObject({ detail: '5 items' })
  expect(headline(s, 'Spent on food')).toContain('47.75')
  expect(headline(s, 'Top restaurants')).toBe('Taco Spot')
  expect(headline(s, 'Most ordered')).toBe('Burrito')
  expect(headline(s, 'Busiest month')).toBe('March')
  expect(doordash.wrap({ 'consumer_order_details.csv': orders }, 2020).slides).toEqual([])
})

test('only the order file is read out of the DoorDash ZIP', async () => {
  const zip = zipSync({
    'consumer_order_details.csv': strToU8(orders),
    'consumer_payment_info.csv': strToU8('"LAST4"\n"1234"\n'),
    'consumer_profile_details.csv': strToU8('"EMAIL"\n"a@b.c"\n'),
  })
  const loaded = await load([new File([zip], 'doordash_data_archive.zip')], [vendor])
  expect(loaded.map((l) => Object.keys(l.files))).toEqual([['consumer_order_details.csv']])
})

test('doordash reads CREATED_AT with fractional seconds as UTC and finds the busiest day', () => {
  const header = orders.split('\n')[0]
  const row = (store: string, at: string) =>
    `"Taco","Mains","${store}","5.00","1","5.00","${at}","${at}","A"`
  const day = [
    row('Taco Spot', '2026-06-14 12:00:00.250000000'),
    row('Pho House', '2026-06-14 18:30:00.500000000'),
  ]
  const wrap = (rows: string[]) =>
    doordash.wrap({ 'consumer_order_details.csv': [header, ...rows].join('\n') }, 2026).slides
  expect(headline(wrap(day), 'Orders placed')).toBe('2')
  expect(wrap(day).find((x) => x.title === 'Busiest day')).toBeUndefined()

  const s = wrap([...day, row('Old Slice', '2026-06-14 23:59:59.750000000')])
  expect(s.find((x) => x.title === 'Busiest day')).toMatchObject({
    value: 'Sunday, June 14',
    detail: '3 orders',
    funFact: true,
  })
  expect(s.find((x) => x.title === 'Busiest month')).toMatchObject({ funFact: true })
})

test('doordash leads into every slide and charts orders by month', () => {
  const s = doordash.wrap({ 'consumer_order_details.csv': orders }, 2026).slides
  expect(s.filter((slide) => !slide.lead).map((slide) => slide.title)).toEqual([])
  const month = s.find((x) => x.title === 'Busiest month')
  expect(month?.kind === 'stat' && month.blocks?.map((b) => b.count)).toEqual([
    0, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0,
  ])
})

test('doordash leaves out a ranking with nothing to rank', () => {
  const header = orders.split('\n')[0]
  const blank = `"","Mains","","5.00","1","5.00","2026-06-14 12:00:00","2026-06-14 12:30:00","A"`
  const s = doordash.wrap({ 'consumer_order_details.csv': `${header}\n${blank}\n` }, 2026).slides
  expect(s.map((x) => x.title)).not.toContain('Top restaurants')
  expect(s.map((x) => x.title)).not.toContain('Most ordered')
})

test('doordash ranks no MASKED item but still counts masked rows in orders, items and spend', () => {
  const header = orders.split('\n')[0]
  const row = (item: string, at: string) =>
    `"${item}","Mains","Corner Pharmacy","4.00","1","4.00","${at}","${at}","A"`
  const csv = [
    header,
    row('MASKED', '2026-05-01 12:00:00'),
    row('MASKED', '2026-05-02 12:00:00'),
    row('MASKED', '2026-05-03 12:00:00'),
    row('Tissues', '2026-05-04 12:00:00'),
  ].join('\n')
  const s = doordash.wrap({ 'consumer_order_details.csv': csv }, 2026).slides
  expect(headline(s, 'Most ordered')).toBe('Tissues')
  const most = s.find((x) => x.title === 'Most ordered')
  expect(most?.kind === 'ranking' && most.items.map((i) => i.label)).toEqual(['Tissues'])
  expect(headline(s, 'Orders placed')).toBe('4')
  expect(s.find((x) => x.title === 'Orders placed')).toMatchObject({ detail: '4 items' })
  expect(headline(s, 'Spent on food')).toContain('16.00')
})

test('doordash leaves out Most ordered when every item of the year is masked', () => {
  const header = orders.split('\n')[0]
  const masked = `"MASKED","Mains","Corner Pharmacy","4.00","1","4.00","2026-05-01 12:00:00","2026-05-01 12:30:00","A"`
  const s = doordash.wrap({ 'consumer_order_details.csv': `${header}\n${masked}\n` }, 2026).slides
  expect(s.map((x) => x.title)).not.toContain('Most ordered')
  expect(headline(s, 'Orders placed')).toBe('1')
})

test('doordash reads CREATED_AT as UTC, so a late-evening order lands on the local day before', () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const header = orders.split('\n')[0]
    const row = (store: string) =>
      `"Taco","Mains","${store}","5.00","1","5.00","2026-06-15 03:00:00.250000000","2026-06-15 03:30:00","A"`
    const csv = [header, row('Taco Spot'), row('Pho House'), row('Old Slice')].join('\n')
    const s = doordash.wrap({ 'consumer_order_details.csv': csv }, 2026).slides
    expect(s.find((x) => x.title === 'Busiest day')).toMatchObject({ value: 'Sunday, June 14' })
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})
