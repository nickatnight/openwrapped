import { busiestMonth, funFacts, lateNight, monthBlocks } from '@/lib/ingest/stats'
import type { Slide, StatSlide } from '@/types/domain'

import type { HackerNewsHandle } from './handles'

type Story = { at: Date; title: string; points: number }

type Stream<T> = { read: T[]; total: number }

export type Activity = { stories: Stream<Story>; comments: Stream<Date> }

// The same grouping formatStat gives the big number on the card.
const grouped = new Intl.NumberFormat().format
const counted = (n: number, noun: string) => `${grouped(n)} ${noun}${n === 1 ? '' : 's'}`

export function hackerNewsSlides({ stories, comments }: Activity): Slide[] {
  const dates = [...stories.read.map((s) => s.at), ...comments.read]
  const posts = stories.total + comments.total
  const partial = dates.length < posts
  const read = `your latest ${grouped(dates.length)} of ${grouped(posts)} posts`
  const note = partial ? `, in ${read}` : ''
  const points = stories.read.reduce((sum, s) => sum + s.points, 0)
  const top = stories.read.reduce<Story | undefined>(
    (a, s) => (s.points > (a?.points ?? 0) ? s : a),
    undefined,
  )
  const storied: Slide[] = stories.total
    ? [
        {
          kind: 'stat',
          title: 'Stories',
          value: stories.total,
          detail: `for ${stories.read.length < stories.total ? 'at least ' : ''}${counted(points, 'point')} in all`,
          lead: 'How many stories did you submit?',
        },
      ]
    : []
  const topped: Slide[] = top
    ? [
        {
          kind: 'stat',
          title: 'Points on your top story',
          value: top.points,
          detail: top.title,
          lead: 'How many points did your best story get?',
        },
      ]
    : []
  const commented: Slide[] = comments.total
    ? [
        {
          kind: 'stat',
          title: 'Comments',
          value: comments.total,
          lead: 'How much did you comment?',
        },
      ]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(partial && { detail: `In ${read}` }),
          lead: 'When did you post the most?',
          blocks: monthBlocks(dates),
          funFact: true,
        },
        {
          kind: 'stat',
          title: 'Late-night posts',
          value: lateNight(dates),
          detail: `Made between midnight and 4am${note}`,
          lead: 'Any posts after midnight?',
          funFact: true,
        },
        ...funFacts(dates, 'posts').map((f): StatSlide => ({ ...f, detail: `${f.detail}${note}` })),
      ]
    : []
  return [...storied, ...topped, ...commented, ...timed]
}

const api = 'https://hn.algolia.com/api/v1/search_by_date'
// HN Search returns at most 1000 hits a query, whatever the page, so older posts are read by moving the time window.
const perPage = 1000
const maxPages = 5

const unreadable = () =>
  new Error("Hacker News Search sent an answer this page can't read. Try again later.")
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

function totalOf(body: unknown) {
  if (!isRecord(body) || !isCount(body.nbHits)) throw unreadable()
  return body.nbHits
}

function hitsOf(body: unknown) {
  const hits = isRecord(body) ? body.hits : undefined
  if (!Array.isArray(hits)) throw unreadable()
  return hits
}

function idOf(hit: unknown) {
  const id = isRecord(hit) ? hit.objectID : undefined
  if (typeof id !== 'string') throw unreadable()
  return id
}

function timeOf(hit: unknown) {
  const seconds = isRecord(hit) ? hit.created_at_i : undefined
  if (!isCount(seconds)) throw unreadable()
  return new Date(seconds * 1000)
}

function storyOf(hit: unknown): Story {
  const at = timeOf(hit)
  const points = isRecord(hit) ? hit.points : undefined
  const title = isRecord(hit) ? hit.title : undefined
  if (typeof title !== 'string' || !(points === null || isCount(points))) throw unreadable()
  return { at, title, points: points ?? 0 }
}

type Get = (url: string, init: RequestInit) => Promise<Response>

export async function fetchHackerNews(
  handle: HackerNewsHandle,
  year: number,
  get: Get,
): Promise<Slide[]> {
  const stop = new AbortController()
  const json = async (query: Record<string, string>): Promise<unknown> => {
    stop.signal.throwIfAborted()
    const deadline = setTimeout(() => stop.abort(), 15_000)
    try {
      let res: Response
      try {
        res = await get(`${api}?${new URLSearchParams(query)}`, {
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: stop.signal,
        })
      } catch {
        throw new Error("Couldn't reach Hacker News Search. Check your connection and try again.")
      }
      if (res.status === 403 || res.status === 429)
        throw new Error(
          'Hacker News Search limits lookups, and the limit is used up. Try again later.',
        )
      if (!res.ok)
        throw new Error(`Hacker News Search answered with error ${res.status}. Try again later.`)
      try {
        return await res.json()
      } catch {
        if (stop.signal.aborted)
          throw new Error("Couldn't reach Hacker News Search. Check your connection and try again.")
        throw unreadable()
      }
    } finally {
      clearTimeout(deadline)
    }
  }

  const start = Date.UTC(year, 0, 1) / 1000
  async function stream<T>(
    tag: 'story' | 'comment',
    attributes: string,
    read: (hit: unknown) => T,
  ) {
    const seen = new Set<string>()
    const items: T[] = []
    let total = 0
    let until = `created_at_i<${Date.UTC(year + 1, 0, 1) / 1000}`
    for (let page = 0; page < maxPages; page++) {
      const body = await json({
        tags: `${tag},author_${handle}`,
        numericFilters: `created_at_i>=${start},${until}`,
        hitsPerPage: String(perPage),
        attributesToRetrieve: attributes,
        attributesToHighlight: 'none',
      })
      if (page === 0) total = totalOf(body)
      const hits = hitsOf(body)
      const readBefore = items.length
      for (const hit of hits) {
        const id = idOf(hit)
        if (seen.has(id)) continue
        seen.add(id)
        items.push(read(hit))
      }
      if (hits.length < perPage || items.length >= total || items.length === readBefore) break
      // A page can end partway through a second, so the next window includes that second again.
      until = `created_at_i<=${Math.min(...hits.map((hit) => timeOf(hit).getTime() / 1000))}`
    }
    return { read: items, total }
  }

  const [stories, comments] = await Promise.all([
    stream('story', 'title,points,created_at_i', storyOf),
    stream('comment', 'created_at_i', timeOf),
  ]).catch((error: unknown) => {
    stop.abort()
    throw error
  })
  if (!stories.total && !comments.total) {
    const ever = totalOf(await json({ tags: `author_${handle}`, hitsPerPage: '0' }))
    throw new Error(
      ever
        ? `No Hacker News stories or comments by ${handle} in ${year}.`
        : `No Hacker News user named ${handle}. Usernames are case-sensitive, so check the capitals.`,
    )
  }
  return hackerNewsSlides({ stories, comments })
}
