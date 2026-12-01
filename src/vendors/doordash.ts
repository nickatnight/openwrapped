import type { Vendor } from '../domain'
import { csv, currencyCode, num } from '../ingest/csv'
import { busiestMonth, ranking } from '../ingest/stats'

// shortcut: CREATED_AT's format is unverified (only headers were checked); a zoneless "YYYY-MM-DD HH:MM:SS" is read as UTC, anything else is left to Date. Check against a real row.
const parseTime = (s = '') => {
  const utc = new Date(s.replace(' ', 'T') + 'Z')
  return isNaN(utc.getTime()) ? new Date(s) : utc
}

export const doordash: Vendor = {
  name: 'DoorDash',
  // Only the order file is read; the export's profile, payment and demographic files never leave the ZIP.
  filePattern: /consumer_order_details\.csv$/,
  how: 'doordash.com → Account → Privacy → Request a copy of your data. Unzip it and drop consumer_order_details.csv.',
  wrap(files, year) {
    const rows = Object.values(files)
      .flatMap(csv)
      .map((r) => Object.assign({}, r, { at: parseTime(r.CREATED_AT) }))
      .filter((r) => r.at.getFullYear() === year)
    if (!rows.length) return []

    // shortcut: the export has one row per item and no order ID, so an order is a store + CREATED_AT pair; two orders from one store in the same second count once.
    const orderKey = (r: (typeof rows)[number]) => `${r.STORE_NAME}\u0000${r.CREATED_AT}`
    const orders = new Map(rows.map((r) => [orderKey(r), r]))
    const items = rows.reduce((s, r) => s + (num(r.QUANTITY) || 1), 0)
    // UNIT_PRICE × QUANTITY rather than SUBTOTAL, which is right whether SUBTOTAL is per item or repeated per order.
    const spent = rows.reduce((s, r) => s + num(r.UNIT_PRICE) * (num(r.QUANTITY) || 1), 0)
    // shortcut: the export has no currency column, so totals are shown in USD; read the country from DELIVERY_ADDRESS if non-US users matter.
    const currency = currencyCode()
    return [
      {
        kind: 'stat',
        title: 'Orders placed',
        value: orders.size,
        detail: `${items.toLocaleString()} items`,
      },
      {
        kind: 'stat',
        title: 'Spent on food',
        value: spent,
        format: { style: 'currency', currency },
        detail: 'Item prices, before fees, tax and tip',
      },
      ranking(
        'Top restaurants',
        [...orders.values()].flatMap((r) => r.STORE_NAME || []),
        'orders',
      ),
      ranking(
        'Most ordered',
        rows.flatMap((r) => r.ITEM || []),
        'times',
      ),
      {
        kind: 'stat',
        title: 'Busiest month',
        value: busiestMonth([...orders.values()].map((r) => r.at)),
      },
    ]
  },
}
