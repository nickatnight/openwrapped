import type { Slide, Vendor } from '../domain'
import { currencyCode, num } from '../ingest/csv'
import { busiestMonth, funFacts, monthBlocks, ranking } from '../ingest/stats'

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

const named: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

// Names come HTML-escaped ("Salt &amp; Smoke"). Decoded by hand, not with a DOM, because vendors also run outside the page.
const decode = (s: string) =>
  s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
    const hex = /^#x/i.test(name)
    const code = name.startsWith('#') ? Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10) : 0
    if (code > 0 && code <= 0x10ffff) return String.fromCodePoint(code)
    return named[name] ?? entity
  })

const text = (v: unknown) => (typeof v === 'string' ? decode(v).trim() : '')

// start_date is the event's wall-clock time with no zone, e.g. "2026-03-14 20:00:00"; "T" without "Z" reads it as local.
const parseLocal = (v: unknown) => new Date(typeof v === 'string' ? v.replace(' ', 'T') : NaN)

const unreadable = () => new Error("Orders.json isn't an Eventbrite order list.")

function parse(file: string): unknown[] {
  let data: unknown
  try {
    data = JSON.parse(file)
  } catch {
    throw unreadable()
  }
  if (
    !Array.isArray(data) ||
    (data.length && !data.some((o) => isRecord(o) && isRecord(o.event_data)))
  )
    throw unreadable()
  return data
}

export const eventbrite: Vendor = {
  name: 'Eventbrite',
  // Only the order list is read; the export's API keys, addresses and profiles never leave the ZIP.
  filePattern: /(^|\/)Orders\.json$/,
  guide: 'how-to/eventbrite/',
  wrap(files, year) {
    const orders = Object.values(files)
      .flatMap(parse)
      .flatMap((o) => {
        const event = isRecord(o) ? o.event_data : undefined
        if (!isRecord(o) || !isRecord(event)) return []
        return {
          name: text(event.event_name),
          venue: text(event.venue),
          organizer: text(event.organizer),
          at: parseLocal(event.start_date),
          gross: typeof o.gross === 'string' ? num(o.gross) : 0,
        }
      })
      .filter((o) => o.at.getFullYear() === year)
    if (!orders.length) return { slides: [] }

    // The export has no ticket count, so two orders for one show (same name and start) are one event; spending sums both.
    const events = new Map<string, (typeof orders)[number]>()
    for (const o of orders) {
      const key = `${o.name}\u0000${o.at.getTime()}`
      const seen = events.get(key)
      events.set(key, { ...o, gross: o.gross + (seen?.gross ?? 0) })
    }
    const list = [...events.values()]
    const free = list.filter((e) => !e.gross).length
    const spent = orders.reduce((s, o) => s + o.gross, 0)
    const dates = list.map((e) => e.at)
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
        value: list.length,
        ...(free ? { detail: `${free.toLocaleString()} free` } : {}),
        lead: "Let's count your events.",
      },
      ...(spent ? [spending] : []),
      ...[
        {
          ...ranking(
            'Top venues',
            list.flatMap((e) => e.venue || []),
            'events',
          ),
          lead: 'Where did you go most?',
        },
        {
          ...ranking(
            'Top organizers',
            list.flatMap((e) => e.organizer || []),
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
