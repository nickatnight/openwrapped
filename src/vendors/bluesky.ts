import type { Slide, StatSlide } from '../domain'
import { busiestMonth, funFacts, lateNight, monthBlocks, ranking } from '../ingest/stats'
import type { BlueskyHandle } from './handles'

type Post = {
  at: Date
  text: string
  likes: number
  reposts: number
  tags: string[]
  reply: boolean
}

// capped: the read stopped at the page cap before reaching the start of the year.
export type Activity = { posts: Post[]; capped: boolean }

// The same grouping formatStat gives the big number on the card.
const grouped = new Intl.NumberFormat().format
const counted = (n: number, one: string, many: string) => `${grouped(n)} ${n === 1 ? one : many}`

const topTextLength = 100

function excerpt(text: string) {
  const chars = [...text.replace(/\s+/g, ' ').trim()]
  if (!chars.length) return '(no text)'
  if (chars.length <= topTextLength) return chars.join('')
  return `${chars
    .slice(0, topTextLength - 1)
    .join('')
    .trimEnd()}…`
}

export function blueskySlides({ posts, capped }: Activity): Slide[] {
  const dates = posts.map((p) => p.at)
  const replies = posts.filter((p) => p.reply).length
  const read = `your latest ${grouped(posts.length)} posts`
  const note = capped ? `, in ${read}` : ''
  const atLeast = capped ? ', at least' : ''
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
          ...ranking('Top hashtags', tags, capped ? `of ${read}` : 'posts'),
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
          ...(capped && { detail: `In ${read}` }),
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
// shortcut: Bluesky has no date filter, so a feed is read back from now; 20 pages of 100 (reposts included) caps a busy year, then the slides say "at least". Raise it if heavy posters ask.
const maxPages = 20

const unreadable = () => new Error("Bluesky sent an answer this page can't read.")
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const listOf = (v: unknown) => {
  if (!Array.isArray(v)) throw unreadable()
  return v
}

type Account = { did: string; optedOut: boolean }

function accountOf(actor: unknown): Account {
  if (!isRecord(actor) || typeof actor.did !== 'string') throw unreadable()
  const labels = listOf(actor.labels ?? [])
  return {
    did: actor.did,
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
      return [f.tag]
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

// Every feed item is the account's own post or its repost of someone's post, so its actor is the account.
function itemOf(item: unknown) {
  const post = isRecord(item) ? item.post : undefined
  if (!isRecord(item) || !isRecord(post)) throw unreadable()
  const author = accountOf(post.author)
  if (item.reason === undefined) return { actor: author, post: postOf(post), by: author.did }
  if (!isRecord(item.reason)) throw unreadable()
  return { actor: accountOf(item.reason.by), post: undefined, by: author.did }
}

function pageOf(body: unknown) {
  if (!isRecord(body)) throw unreadable()
  const { cursor } = body
  if (cursor !== undefined && typeof cursor !== 'string') throw unreadable()
  return { items: listOf(body.feed).map(itemOf), next: cursor || undefined }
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
        throw new Error("Couldn't reach Bluesky.")
      }
      if (res.status === 429)
        throw new Error("Bluesky's limit for lookups was hit. Try again in a few minutes.")
      if (res.status === 400) {
        const body: unknown = await res.json().catch(() => undefined)
        if (isRecord(body) && body.message === 'Profile not found')
          throw new Error(`No Bluesky account named ${handle}.`)
      }
      if (!res.ok) throw new Error(`Bluesky answered ${res.status}.`)
      try {
        return await res.json()
      } catch {
        if (stop.signal.aborted) throw new Error("Couldn't reach Bluesky.")
        throw unreadable()
      }
    } finally {
      clearTimeout(deadline)
    }
  }

  const start = new Date(year, 0, 1)
  const posts: Post[] = []
  let account: Account | undefined
  let cursor: string | undefined
  let capped = false
  for (let read = 1; ; read++) {
    const { items, next } = pageOf(await page(cursor))
    account ??= items[0]?.actor
    if (account?.optedOut)
      throw new Error(
        `${handle} asked Bluesky not to show their posts to signed-out viewers, so there's no wrap for them.`,
      )
    let passed = false
    for (const { post, by } of items) {
      if (!post || by !== account?.did) continue
      if (post.at.getFullYear() === year) posts.push(post)
      if (post.at < start) passed = true
    }
    if (passed || !next) break
    if (read === maxPages) {
      capped = true
      break
    }
    cursor = next
  }
  if (!posts.length) throw new Error(`No Bluesky posts or replies by ${handle} in ${year}.`)
  return blueskySlides({ posts, capped })
}
