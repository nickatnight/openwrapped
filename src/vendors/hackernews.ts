import type { Slide, StatSlide } from '../domain'
import { busiestMonth, funFacts, lateNight, monthBlocks } from '../ingest/stats'
import type { HackerNewsHandle } from './handles'

type Story = { at: Date; title: string; points: number }

/** The counts are HN Search's exact totals; the lists hold the posts read, which may be fewer. */
export type Activity = {
  stories: Story[]
  comments: Date[]
  storyCount: number
  commentCount: number
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function hackerNewsSlides({
  stories,
  comments,
  storyCount,
  commentCount,
}: Activity): Slide[] {
  const dates = [...stories.map((s) => s.at), ...comments]
  const posts = storyCount + commentCount
  const read = `${dates.length} of your ${posts} posts`
  const note = dates.length < posts ? `, in ${read}` : ''
  const points = stories.reduce((sum, s) => sum + s.points, 0)
  const top = stories.reduce<Story | undefined>(
    (a, s) => (s.points > (a?.points ?? 0) ? s : a),
    undefined,
  )
  const storied: Slide[] = storyCount
    ? [
        {
          kind: 'stat',
          title: 'Stories',
          value: storyCount,
          detail: `for ${stories.length < storyCount ? 'at least ' : ''}${counted(points, 'point')} in all`,
          lead: 'How many stories did you submit?',
        },
      ]
    : []
  const topped: Slide[] = top
    ? [
        {
          kind: 'stat',
          title: 'Top story',
          value: top.points,
          detail: top.title,
          lead: 'Which story scored the most points?',
        },
      ]
    : []
  const commented: Slide[] = commentCount
    ? [{ kind: 'stat', title: 'Comments', value: commentCount, lead: 'How much did you comment?' }]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(note && { detail: `In ${read}` }),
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
// HN Search allows 10,000 requests an hour per IP; a lookup makes at most 10 (3 when the year is empty).
const maxPages = 5

const unreadable = () => new Error("Hacker News search sent an answer this page can't read.")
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
        throw new Error("Couldn't reach Hacker News search.")
      }
      if (res.status === 403 || res.status === 429)
        throw new Error("Hacker News search's limit for lookups was hit. Try again later.")
      if (!res.ok) throw new Error(`Hacker News search answered ${res.status}.`)
      try {
        return await res.json()
      } catch {
        if (stop.signal.aborted) throw new Error("Couldn't reach Hacker News search.")
        throw unreadable()
      }
    } finally {
      clearTimeout(deadline)
    }
  }

  const start = Date.UTC(year, 0, 1) / 1000
  // shortcut: posts sharing the oldest second of a full page but left off it are skipped; the counts stay exact. Read with <= and drop repeats by objectID if timing slides look short.
  async function stream<T extends { at: Date }>(
    tag: 'story' | 'comment',
    attributes: string,
    read: (hit: unknown) => T,
  ) {
    const items: T[] = []
    let total = 0
    let before = Date.UTC(year + 1, 0, 1) / 1000
    for (let page = 0; page < maxPages; page++) {
      const body = await json({
        tags: `${tag},author_${handle}`,
        numericFilters: `created_at_i>=${start},created_at_i<${before}`,
        hitsPerPage: String(perPage),
        attributesToRetrieve: attributes,
        attributesToHighlight: 'none',
      })
      if (page === 0) total = totalOf(body)
      const hits = hitsOf(body).map(read)
      items.push(...hits)
      if (hits.length < perPage || items.length >= total) break
      before = Math.min(...hits.map((h) => h.at.getTime() / 1000))
    }
    return { items, total }
  }

  const [stories, comments] = await Promise.all([
    stream('story', 'title,points,created_at_i', storyOf),
    stream('comment', 'created_at_i', (hit) => ({ at: timeOf(hit) })),
  ]).catch((error: unknown) => {
    stop.abort()
    throw error
  })
  if (!stories.total && !comments.total) {
    const ever = totalOf(await json({ tags: `author_${handle}`, hitsPerPage: '0' }))
    throw new Error(
      ever
        ? `No Hacker News stories or comments by ${handle} in ${year}.`
        : `No Hacker News user named ${handle}. Usernames are case-sensitive.`,
    )
  }
  return hackerNewsSlides({
    stories: stories.items,
    comments: comments.items.map((c) => c.at),
    storyCount: stories.total,
    commentCount: comments.total,
  })
}
