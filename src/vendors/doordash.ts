import type { Slide, Vendor } from '../domain'
import { csv, currencyCode, num } from '../ingest/csv'
import { busiestMonth, funFacts, monthBlocks, ranking } from '../ingest/stats'

const toMilliseconds = (s: string) => s.replace(/(\.\d{3})\d+$/, '$1')

// CREATED_AT is UTC with no zone and nine fraction digits, e.g. "2026-06-14 18:30:00.500000000" (format checked against a real export). Anything else is left to Date.
const parseTime = (s = '') => {
  const utc = new Date(`${toMilliseconds(s.replace(' ', 'T'))}Z`)
  return Number.isNaN(utc.getTime()) ? new Date(s) : utc
}

export const doordash: Vendor = {
  name: 'DoorDash',
  // Only the order file is read; the export's profile, payment and demographic files never leave the ZIP.
  filePattern: /consumer_order_details\.csv$/,
  guide: 'how-to/doordash/',
  wrap(files, year) {
    const rows = Object.values(files)
      .flatMap(csv)
      .map((r) => Object.assign({}, r, { at: parseTime(r.CREATED_AT) }))
      .filter((r) => r.at.getFullYear() === year)
    if (!rows.length) return { slides: [] }

    // shortcut: the export has one row per item and no order ID, so an order is a store + CREATED_AT pair; two orders from one store in the same second count once.
    const orderKey = (r: (typeof rows)[number]) => `${r.STORE_NAME}\u0000${r.CREATED_AT}`
    const orders = new Map(rows.map((r) => [orderKey(r), r]))
    const items = rows.reduce((s, r) => s + (num(r.QUANTITY) || 1), 0)
    // UNIT_PRICE × QUANTITY rather than SUBTOTAL, which is right whether SUBTOTAL is per item or repeated per order.
    // shortcut: UNIT_PRICE is read as a plain decimal like "10.00", a format never checked against a real export; check one before trusting the total.
    const spent = rows.reduce((s, r) => s + num(r.UNIT_PRICE) * (num(r.QUANTITY) || 1), 0)
    // shortcut: the export has no currency column, so totals are shown in USD; read the country from DELIVERY_ADDRESS if non-US users matter.
    const currency = currencyCode()
    const slides: Slide[] = [
      {
        kind: 'stat',
        title: 'Orders placed',
        value: orders.size,
        detail: `${items.toLocaleString()} items`,
        lead: "Let's count your orders.",
      },
      {
        kind: 'stat',
        title: 'Spent on food',
        value: spent,
        format: { style: 'currency', currency },
        detail: 'Item prices, before fees, tax and tip',
        lead: 'How much went on food?',
      },
      ...[
        {
          ...ranking(
            'Top restaurants',
            [...orders.values()].flatMap((r) => r.STORE_NAME || []),
            'orders',
          ),
          lead: 'Where did you order from most?',
        },
        {
          ...ranking(
            'Most ordered',
            // DoorDash's export writes MASKED for sensitive item names; those rows still count above, but have no name to rank.
            rows.flatMap((r) => (r.ITEM && r.ITEM !== 'MASKED' ? r.ITEM : [])),
            'times',
          ),
          lead: 'And what did you order most?',
        },
      ].filter((r) => r.items.length),
      {
        kind: 'stat',
        title: 'Busiest month',
        value: busiestMonth([...orders.values()].map((r) => r.at)),
        lead: 'When did you order the most?',
        blocks: monthBlocks([...orders.values()].map((r) => r.at)),
        funFact: true,
      },
      ...funFacts(
        [...orders.values()].map((r) => r.at),
        'orders',
      ),
    ]
    return { slides }
  },
}
