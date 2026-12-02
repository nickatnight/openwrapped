import type { Slide, Vendor } from '../domain'
import { csv } from '../ingest/csv'
import { funFacts, lateNight, mostCommon, ranking, rankingOf, top } from '../ingest/stats'

const seconds = (d = '') => d.split(':').reduce((s, part) => s * 60 + Number(part), 0)

const rowsOf = (files: Record<string, string>, year: number) =>
  Object.values(files)
    .flatMap(csv)
    .filter((r) => !r['Supplemental Video Type'])
    .map((r) =>
      Object.assign({}, r, { at: new Date(`${(r['Start Time'] ?? '').replace(' ', 'T')}Z`) }),
    ) // Netflix times are UTC
    .filter((r) => r.at.getFullYear() === year)

type Row = ReturnType<typeof rowsOf>[number]

const hoursOf = (rows: Row[]) => rows.reduce((s, r) => s + seconds(r.Duration), 0) / 3600
// shortcut: a show is the title up to its first ':', so a movie with a colon in its name is cut short; parse the
// "Show: Season N: Episode" shape when a cut movie title shows up in Top shows or Everyone's favorite.
const showsOf = (rows: Row[]) => rows.map((r) => (r.Title ?? '').split(':')[0]?.trim() ?? '')

function slidesOf(rows: Row[]): Slide[] {
  if (!rows.length) return []
  return [
    {
      kind: 'stat',
      title: 'Hours watched',
      value: Math.round(hoursOf(rows)),
      detail: `${rows.length.toLocaleString()} viewing sessions`,
      lead: 'How much did you watch?',
    },
    {
      ...ranking('Top shows', showsOf(rows), 'sessions'),
      lead: 'What did you keep coming back to?',
    },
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

function byProfile(rows: Row[]) {
  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    const name = r['Profile Name']?.trim() || 'Unknown profile'
    const group = groups.get(name)
    if (group) group.push(r)
    else groups.set(name, [r])
  }
  return [...groups].sort((a, b) => hoursOf(b[1]) - hoursOf(a[1]))
}

export const netflix: Vendor = {
  name: 'Netflix',
  filePattern: /ViewingActivity\.csv$/,
  guide: 'how-to/netflix/',
  wrap(files, year) {
    const rows = rowsOf(files, year)
    const slides = slidesOf(rows)
    const profiles = byProfile(rows)
    // shortcut: the comparison rankings show the top 5 groups, so with 5 named profiles plus blank names (Unknown
    // profile) the smallest drops off; give rankingOf a size when a real export shows 6 groups.
    if (profiles.length > 1) {
      const hours = profiles.map(([name, profileRows]): [string, number] => [
        name,
        Math.round(hoursOf(profileRows)),
      ])
      const favorites = profiles.flatMap(([name, profileRows]) =>
        top(showsOf(profileRows), 1).map(([show, n]): [string, number] => [`${name}: ${show}`, n]),
      )
      slides.splice(2, 0, {
        ...rankingOf('Who watched most', new Map(hours), 'hours'),
        lead: 'Who watched the most?',
      })
      slides.splice(3, 0, {
        ...rankingOf("Everyone's favorite", new Map(favorites), 'sessions'),
        lead: 'What did each profile love?',
      })
    }
    return slides
  },
  profiles: (files, year) =>
    byProfile(rowsOf(files, year)).map(([name, rows]) => ({ name, slides: slidesOf(rows) })),
}
