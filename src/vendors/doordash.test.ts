// Synthetic rows under the real consumer_order_details.csv headers; value formats (dates, money) are unverified.
import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'

import { load } from '../ingest/load'
import { doordash } from './doordash'
import { headline } from './fixtures'

const orders = `"ITEM","CATEGORY","STORE_NAME","UNIT_PRICE","QUANTITY","SUBTOTAL","CREATED_AT","DELIVERY_TIME","DELIVERY_ADDRESS"
"Burrito","Mains","Taco Spot","10.00","2","20.00","2026-03-01 02:10:00","2026-03-01 02:45:00","A"
"Chips","Sides","Taco Spot","3.50","1","3.50","2026-03-01 02:10:00","2026-03-01 02:45:00","A"
"Burrito","Mains","Taco Spot","10.00","1","10.00","2026-03-15 19:00:00","2026-03-15 19:30:00","A"
"Pho","Soups","Pho House","14.25","1","14.25","2026-04-02 20:00:00","2026-04-02 20:40:00","A"
"Pizza","Mains","Old Slice","20.00","1","20.00","2025-12-31 23:00:00","2025-12-31 23:40:00","A"
`

test('doordash', () => {
  const s = doordash.wrap({ 'consumer_order_details.csv': orders }, 2026)
  expect(headline(s, 'Orders placed')).toBe('3')
  expect(s.find((x) => x.title === 'Orders placed')).toMatchObject({ detail: '5 items' })
  expect(headline(s, 'Spent on food')).toContain('47.75')
  expect(headline(s, 'Top restaurants')).toBe('Taco Spot')
  expect(headline(s, 'Most ordered')).toBe('Burrito')
  expect(headline(s, 'Busiest month')).toBe('March')
  expect(doordash.wrap({ 'consumer_order_details.csv': orders }, 2020)).toEqual([])
})

test('only the order file is read out of the DoorDash ZIP', async () => {
  const zip = zipSync({
    'consumer_order_details.csv': strToU8(orders),
    'consumer_payment_info.csv': strToU8('"LAST4"\n"1234"\n'),
    'consumer_profile_details.csv': strToU8('"EMAIL"\n"a@b.c"\n'),
  })
  const loaded = await load([new File([zip], 'doordash_data_archive.zip')], [doordash])
  expect(loaded.map((l) => Object.keys(l.files))).toEqual([['consumer_order_details.csv']])
})
