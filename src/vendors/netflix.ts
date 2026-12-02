import type { Slide, Vendor } from '../domain'
import { csv } from '../ingest/csv'
import { funFacts, lateNight, mostCommon, ranking } from '../ingest/stats'

const seconds = (d = '') => d.split(':').reduce((s, part) => s * 60 + Number(part), 0)

const rowsOf = (files: Record<string, string>, year: number) =>
  Object.values(files)
    .flatMap(csv)
    .filter((r) => !r['Supplemental Video Type']) // trailers, previews, recaps
    .map((r) =>
      Object.assign({}, r, { at: new Date(`${(r['Start Time'] ?? '').replace(' ', 'T')}Z`) }),
    ) // Netflix times are UTC
    .filter((r) => r.at.getFullYear() === year)

type Row = ReturnType<typeof rowsOf>[number]

const hoursOf = (rows: Row[]) => rows.reduce((s, r) => s + seconds(r.Duration), 0) / 3600

function slidesOf(rows: Row[]): Slide[] {
  if (!rows.length) return []
  // shortcut: show = text before the first ':', so movies with a colon in the name get cut; fine for a top-5 list.
  const shows = rows.map((r) => (r.Title ?? '').split(':')[0]?.trim() ?? '')
  return [
    {
      kind: 'stat',
      title: 'Hours watched',
      value: Math.round(hoursOf(rows)),
      detail: `${rows.length.toLocaleString()} viewing sessions`,
      lead: 'How much did you watch?',
    },
    { ...ranking('Top shows', shows, 'sessions'), lead: 'What did you keep coming back to?' },
    {
      kind: 'stat',
      title: 'Late-night sessions',
      value: lateNight(rows.map((r) => r.at)),
      detail: 'Started between midnight and 4am',
      lead: 'Any late nights?',
      funFact: true,
    },
    {
      kind: 'stat',
      title: 'Favorite device',
      value: mostCommon(rows.map((r) => r['Device Type'] ?? '')),
      lead: 'Where did you watch?',
    },
    ...funFacts(
      rows.map((r) => r.at),
      'sessions',
    ),
  ]
}

/** Each profile's rows, most hours first. A blank name counts as one profile. */
function byProfile(rows: Row[]) {
  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    const name = r['Profile Name']?.trim() || 'Unknown profile'
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name)?.push(r)
  }
  return [...groups].sort((a, b) => hoursOf(b[1]) - hoursOf(a[1]))
}

export const netflix: Vendor = {
  name: 'Netflix',
  filePattern: /ViewingActivity\.csv$/,
  guide: 'how-to/netflix/',
  wrap: (files, year) => slidesOf(rowsOf(files, year)),
  profiles: (files, year) =>
    byProfile(rowsOf(files, year)).map(([name, rows]) => ({ name, slides: slidesOf(rows) })),
}
