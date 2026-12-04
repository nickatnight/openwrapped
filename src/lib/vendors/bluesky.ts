import { busiestMonth, funFacts, lateNight, monthBlocks, ranking } from '@/lib/ingest/stats'
import type { Slide, StatSlide } from '@/types/domain'

import type { BlueskyHandle } from './handles'

// The same grouping formatStat gives the big number on the card.
const grouped = new Intl.NumberFormat().format

type Post = {
  at: Date
  text: string
  likes: number
  reposts: number
  tags: string[]
  reply: boolean
}

export type Activity = { posts: Post[]; hitPageCap: boolean }

const counted = (n: number, one: string, many: string) => `${grouped(n)} ${n === 1 ? one : many}`

const topTextLength = 100
const maxTagLength = 64

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
const graphemes = (text: string) => [...segmenter.segment(text)].map((s) => s.segment)

function excerpt(text: string) {
  const chars = graphemes(text.replace(/\s+/g, ' ').trim())
  if (!chars.length) return '(no text)'
  if (chars.length <= topTextLength) return chars.join('')
  const cut = chars
    .slice(0, topTextLength - 1)
    .join('')
    .trimEnd()
  return `${cut}…`
}

export function blueskySlides({ posts, hitPageCap }: Activity): Slide[] {
  const dates = posts.map((p) => p.at)
  const replies = posts.filter((p) => p.reply).length
  const read = `your latest ${grouped(posts.length)} posts`
  const note = hitPageCap ? `, in ${read}` : ''
  const atLeast = hitPageCap ? ', at least' : ''
  const likes = posts.reduce((sum, p) => sum + p.likes, 0)
  const reposts = posts.reduce((sum, p) => sum + p.reposts, 0)
  const top = posts.reduce<Post | undefined>(
    (a, p) => (p.likes > (a?.likes ?? 0) ? p : a),
    undefined,
  )
  const tags = posts.flatMap((p) => [...new Set(p.tags.map((t) => `#${t.toLowerCase()}`))])

  const posted: Slide[] = posts.length
    ? [
        {
          kind: 'stat',
          title: 'Posts',
          value: posts.length - replies,
          detail: `and ${counted(replies, 'reply', 'replies')}${atLeast}`,
          lead: 'How much did you post?',
        },
      ]
    : []
  const liked: Slide[] =
    likes || reposts
      ? [
          {
            kind: 'stat',
            title: 'Likes received',
            value: likes,
            detail: `and ${counted(reposts, 'repost', 'reposts')}${atLeast}`,
            lead: 'How many likes did your posts get?',
          },
        ]
      : []
  const topped: Slide[] = top
    ? [
        {
          kind: 'stat',
          title: 'Likes on your top post',
          value: top.likes,
          detail: excerpt(top.text),
          lead: 'Which post did people like most?',
        },
      ]
    : []
  const tagged: Slide[] = tags.length
    ? [
        {
          ...ranking('Top hashtags', tags, hitPageCap ? `of ${read}` : 'posts'),
          lead: 'Which hashtags did you use most?',
        },
      ]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(hitPageCap && { detail: `In ${read}` }),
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
  return [...posted, ...liked, ...topped, ...tagged, ...timed]
}

const api = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed'
const perPage = 100
// shortcut: Bluesky has no date filter, so the feed is read back from today and 20 pages of 100 items (reposts included) end a busy year early, with slides that say "at least"; raise it if heavy posters ask.
const maxPages = 20

const unreadable = () => new Error("Bluesky sent an answer this page can't read. Try again later.")
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const listOf = (v: unknown) => {
  if (!Array.isArray(v)) throw unreadable()
  return v
}

type Actor = { did: string; handle: string; optedOut: boolean }

function actorOf(actor: unknown): Actor {
  if (!isRecord(actor) || typeof actor.did !== 'string' || typeof actor.handle !== 'string')
    throw unreadable()
  const labels = listOf(actor.labels ?? [])
  return {
    did: actor.did,
    handle: actor.handle.toLowerCase(),
    optedOut: labels.some((l) => isRecord(l) && l.val === '!no-unauthenticated'),
  }
}

function countOf(v: unknown) {
  if (v === undefined) return 0
  if (!isCount(v)) throw unreadable()
  return v
}

function tagsOf(facets: unknown) {
  return listOf(facets ?? []).flatMap((facet) =>
    listOf(isRecord(facet) ? facet.features : undefined).flatMap((f) => {
      if (!isRecord(f) || f.$type !== 'app.bsky.richtext.facet#tag') return []
      if (typeof f.tag !== 'string') throw unreadable()
      const length = graphemes(f.tag).length
      return length && length <= maxTagLength ? [f.tag] : []
    }),
  )
}

function postOf(post: Record<string, unknown>): Post {
  const record = post.record
  if (!isRecord(record) || typeof record.text !== 'string') throw unreadable()
  const created = typeof record.createdAt === 'string' ? record.createdAt : ''
  const at = new Date(/^\d{4}-\d\d-\d\dT/.test(created) ? created : NaN)
  if (Number.isNaN(at.getTime())) throw unreadable()
  return {
    at,
    text: record.text,
    likes: countOf(post.likeCount),
    reposts: countOf(post.repostCount),
    tags: tagsOf(record.facets),
    reply: record.reply !== undefined,
  }
}

type Item = { actor: Actor; post?: Record<string, unknown> }

function itemOf(item: unknown): Item[] {
  const post = isRecord(item) ? item.post : undefined
  if (!isRecord(item) || !isRecord(post)) throw unreadable()
  if (item.reason === undefined) return [{ actor: actorOf(post.author), post }]
  if (!isRecord(item.reason)) throw unreadable()
  if (item.reason.$type !== 'app.bsky.feed.defs#reasonRepost') return []
  return [{ actor: actorOf(item.reason.by) }]
}

function pageOf(body: unknown) {
  if (!isRecord(body)) throw unreadable()
  const { cursor } = body
  if (cursor !== undefined && typeof cursor !== 'string') throw unreadable()
  return { items: listOf(body.feed).flatMap(itemOf), next: cursor || undefined }
}

type Get = (url: string, init: RequestInit) => Promise<Response>

export async function fetchBluesky(
  handle: BlueskyHandle,
  year: number,
  get: Get,
): Promise<Slide[]> {
  const page = async (cursor?: string): Promise<unknown> => {
    const query = { actor: handle, filter: 'posts_with_replies', limit: String(perPage) }
    const url = `${api}?${new URLSearchParams(cursor === undefined ? query : { ...query, cursor })}`
    const stop = new AbortController()
    const deadline = setTimeout(() => stop.abort(), 15_000)
    try {
      let res: Response
      try {
        res = await get(url, {
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: stop.signal,
        })
      } catch {
        throw new Error("Couldn't reach Bluesky. Check your connection and try again.")
      }
      if (res.status === 429)
        throw new Error(
          'Bluesky limits lookups, and the limit is used up. Try again in a few minutes.',
        )
      if (res.status === 400) {
        const body: unknown = await res.json().catch(() => undefined)
        if (isRecord(body) && body.message === 'Profile not found')
          throw new Error(`No Bluesky account named ${handle}. Check the spelling.`)
      }
      if (!res.ok) throw new Error(`Bluesky answered with error ${res.status}. Try again later.`)
      try {
        return await res.json()
      } catch {
        if (stop.signal.aborted)
          throw new Error("Couldn't reach Bluesky. Check your connection and try again.")
        throw unreadable()
      }
    } finally {
      clearTimeout(deadline)
    }
  }

  const start = new Date(year, 0, 1)
  const posts: Post[] = []
  let account: Actor | undefined
  let cursor: string | undefined
  let hitPageCap = false
  for (let read = 1; ; read++) {
    const { items, next } = pageOf(await page(cursor))
    account ??= items.find((i) => i.actor.handle === handle)?.actor
    // An author feed holds only that account's posts and reposts, so no match means Bluesky shows another handle, such as handle.invalid.
    if (!account && items.length)
      throw new Error(
        `Bluesky didn't confirm that ${handle} is this account's handle right now. Try again later.`,
      )
    const own = items.filter((i) => i.actor.did === account?.did)
    if (own.some((i) => i.actor.optedOut))
      throw new Error(
        `${handle} asked Bluesky to hide their posts from people who aren't signed in, so there's no wrap.`,
      )
    let passed = false
    for (const item of own) {
      if (!item.post) continue
      const post = postOf(item.post)
      if (post.at.getFullYear() === year) posts.push(post)
      if (post.at < start) passed = true
    }
    if (passed || !next) break
    if (read === maxPages) {
      hitPageCap = true
      break
    }
    cursor = next
  }
  if (!posts.length && hitPageCap)
    throw new Error(
      `${handle}'s latest ${grouped(maxPages * perPage)} feed items don't reach back to ${year}. An account this busy can't be wrapped for ${year}.`,
    )
  if (!posts.length) throw new Error(`No Bluesky posts or replies by ${handle} in ${year}.`)
  return blueskySlides({ posts, hitPageCap })
}
