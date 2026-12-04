import { currencyCode, num } from '@/lib/ingest/csv'
import { busiestMonth, funFacts, monthBlocks, ranking } from '@/lib/ingest/stats'
import type { Slide, Vendor } from '@/types/domain'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const named = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
  ['nbsp', '\u00a0'],
])

// Names come HTML-escaped ("Salt &amp; Smoke").
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    const hex = /^#x/i.test(name)
    const code = name.startsWith('#') ? Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10) : 0
    const surrogate = code >= 0xd800 && code <= 0xdfff
    if (code > 0 && code <= 0x10ffff && !surrogate) return String.fromCodePoint(code)
    return named.get(name) ?? entity
  })

const text = (v: unknown) => (typeof v === 'string' ? decode(v).trim() : '')

// start_date is the event's wall-clock time with no zone, e.g. "2026-03-14 20:00:00"; "T" without "Z" reads it as local.
const parseLocal = (v: unknown) => new Date(typeof v === 'string' ? v.replace(' ', 'T') : NaN)

type RawOrder = { event_data: Record<string, unknown>; gross?: unknown }

const isOrder = (o: unknown): o is RawOrder => isRecord(o) && isRecord(o.event_data)

const unreadable = () => new Error("Orders.json isn't an Eventbrite order list.")

function parse(file: string): unknown[] {
  let data: unknown
  try {
    data = JSON.parse(file)
  } catch {
    throw unreadable()
  }
  if (!Array.isArray(data) || (data.length && !data.some(isOrder))) throw unreadable()
  return data
}

function toOrder({ event_data: event, gross }: RawOrder) {
  return {
    name: text(event.event_name),
    venue: text(event.venue),
    organizer: text(event.organizer),
    at: parseLocal(event.start_date),
    gross: typeof gross === 'string' ? num(gross) : 0,
  }
}

type Order = ReturnType<typeof toOrder>

function oneEventPerShow(orders: Order[]) {
  const shows = new Map<string, Order>()
  for (const o of orders) {
    const key = `${o.name}\u0000${o.at.getTime()}`
    shows.set(key, { ...o, gross: o.gross + (shows.get(key)?.gross ?? 0) })
  }
  return [...shows.values()]
}

export const eventbrite: Vendor = {
  name: 'Eventbrite',
  filePattern: /(^|\/)Orders\.json$/,
  guide: 'how-to/eventbrite/',
  delivery: "Emailed as a ZIP when it's ready",
  wrap(files, year) {
    const orders = Object.values(files)
      .flatMap(parse)
      .filter(isOrder)
      .map(toOrder)
      .filter((o) => o.at.getFullYear() === year)
    if (!orders.length) return { slides: [] }

    const events = oneEventPerShow(orders)
    const free = events.filter((e) => !e.gross).length
    const spent = orders.reduce((s, o) => s + o.gross, 0)
    const dates = events.map((e) => e.at)
    // shortcut: the export has no currency field, so totals are shown in USD; read the country from order_addresses if non-US buyers matter.
    const spending: Slide = {
      kind: 'stat',
      title: 'Spent on tickets',
      value: spent,
      format: { style: 'currency', currency: currencyCode() },
      detail: 'Order totals, fees included',
      lead: 'How much went on tickets?',
    }
    const slides: Slide[] = [
      {
        kind: 'stat',
        title: 'Events',
        value: events.length,
        ...(free ? { detail: `${free.toLocaleString()} free` } : {}),
        lead: "Let's count your events.",
      },
      ...(spent ? [spending] : []),
      ...[
        {
          ...ranking(
            'Top venues',
            events.flatMap((e) => e.venue || []),
            'events',
          ),
          lead: 'Where did you go most?',
        },
        {
          ...ranking(
            'Top organizers',
            events.flatMap((e) => e.organizer || []),
            'events',
          ),
          lead: 'Whose events did you keep going to?',
        },
      ].filter((r) => r.items.length),
      {
        kind: 'stat',
        title: 'Busiest month',
        value: busiestMonth(dates),
        lead: 'When were you out the most?',
        blocks: monthBlocks(dates),
        funFact: true,
      },
      ...funFacts(dates, 'events'),
    ]
    return { slides }
  },
}
