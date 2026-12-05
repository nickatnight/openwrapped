import { assert, expect, test, vi } from 'vitest'

import { cspFor } from '@/lib/csp'
import type { Slide } from '@/types/domain'

import { type Activity, blueskySlides, fetchBluesky } from './bluesky'
import { bskyNotFound, bskyOptOut, bskyPage, bskyPost, bskyRepost, bskyStrayPost } from './fixtures'
import { parseBlueskyHandle as parseHandle } from './handles'

test('a handle is a domain name, so a custom domain is accepted', () => {
  expect(parseHandle('name.example.org')).toBe('name.example.org')
  expect(parseHandle('nick.dev')).toBe('nick.dev')
  expect(parseHandle('a-b.c-d.example9.org')).toBe('a-b.c-d.example9.org')
  expect(parseHandle('x.co')).toBe('x.co')
})

test('one leading @, surrounding spaces and letter case are dropped', () => {
  expect(parseHandle('  @Someone.COM ')).toBe('someone.com')
})

test('a name with no dot is not a handle, since the bsky.social part is required', () => {
  expect(parseHandle('someone')).toBeUndefined()
})

test('a segment is 1 to 63 characters', () => {
  expect(parseHandle(`${'a'.repeat(63)}.com`)).toBe(`${'a'.repeat(63)}.com`)
  expect(parseHandle(`${'a'.repeat(64)}.com`)).toBeUndefined()
})

test('a handle is at most 253 characters', () => {
  const at253 = `${Array.from({ length: 4 }, () => 'a'.repeat(62)).join('.')}.c`
  expect(at253).toHaveLength(253)
  expect(parseHandle(at253)).toBe(at253)
  expect(parseHandle(`a${at253}`)).toBeUndefined()
})

test.each([
  '',
  '   ',
  '@',
  '@@name.example.org',
  '-xyz.bsky.social',
  'xyz-.bsky.social',
  'xyz.bsky.social-',
  'xyz.bsky.9social',
  'xyz.bsky.123',
  'xyz..bsky.social',
  '.xyz.bsky.social',
  'xyz.bsky.social.',
  'xyz_b.bsky.social',
  'xyz b.bsky.social',
  'xyz.bsky.social&cursor=x',
  'xÿz.bsky.social',
  'did:plc:z72i7hdynmk6r22z27h6tvur',
  'https://bsky.app/profile/name.example.org/post/3k',
])('%j is not a Bluesky handle', (raw) => {
  expect(parseHandle(raw)).toBeUndefined()
})

const at = (local: string) => new Date(local)

const post = (local: string, overrides: Partial<Activity['posts'][number]> = {}) => ({
  at: at(local),
  text: 'v1.138 is live!',
  likes: 0,
  reposts: 0,
  tags: [],
  reply: false,
  ...overrides,
})

const year: Activity['posts'] = [
  post('2026-11-19T18:33:36', { likes: 2901, reposts: 381, tags: ['Bluesky', 'release'] }),
  post('2026-11-19T21:39:02', { reply: true, likes: 1504, reposts: 74, tags: ['bluesky'] }),
  post('2026-11-18T17:05:26', { text: 'Encrypted DMs', likes: 3378, reposts: 544 }),
  post('2026-11-20T01:00:00', { reply: true, likes: 12 }),
  post('2026-11-19T09:00:00', { reply: true }),
  post('2026-03-04T12:00:00', { text: "That's just science", likes: 7997, reposts: 515 }),
]

const summary = (slides: Slide[]) =>
  slides.map((s) =>
    s.kind === 'stat'
      ? [s.title, s.value, s.detail]
      : [s.title, s.items.map((i) => `${i.label} ${i.count} ${s.unit}`)],
  )

test('a year of posts and replies gives posts, likes, top post, hashtags, busiest month, late-night and fun-fact slides', () => {
  expect(summary(blueskySlides({ posts: year, hitPageCap: false }))).toEqual([
    ['Posts', 3, 'and 3 replies'],
    ['Likes received', 15792, 'and 1,514 reposts'],
    ['Likes on your top post', 7997, "That's just science"],
    ['Top hashtags', ['#bluesky 2 posts', '#release 1 posts']],
    ['Busiest month', 'November', undefined],
    ['Late-night posts', 1, 'Made between midnight and 4am'],
    ['Busiest day', 'Thursday, November 19', '3 posts'],
    ['Longest streak', '3 days', 'of posts in a row'],
  ])
})

test('a hashtag a post repeats is counted once for that post', () => {
  const posts = [post('2026-03-04T12:00:00', { tags: ['art', 'Art', 'ART'] })]
  expect(blueskySlides({ posts, hitPageCap: false })).toContainEqual(
    expect.objectContaining({ title: 'Top hashtags', items: [{ label: '#art', count: 1 }] }),
  )
})

test('the busiest month lights its column and the timing slides are fun facts', () => {
  const slides = blueskySlides({ posts: year, hitPageCap: false })
  expect(slides.find((s) => s.title === 'Busiest month')).toMatchObject({
    funFact: true,
    blocks: expect.arrayContaining([{ label: 'N', count: 5, highlight: true }]),
  })
  expect(slides.find((s) => s.title === 'Late-night posts')).toMatchObject({ funFact: true })
})

test('one post and one reply are counted in the singular', () => {
  const posts = [
    post('2026-03-04T12:00:00', { likes: 1, reposts: 1 }),
    post('2026-03-05T12:00:00', { reply: true }),
  ]
  expect(summary(blueskySlides({ posts, hitPageCap: false })).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 1 reply'],
    ['Likes received', 1, 'and 1 repost'],
  ])
})

test('a replies-only year still gets the posts slide, its value 0', () => {
  const posts = [post('2026-03-04T12:00:00', { reply: true, likes: 3 })]
  expect(summary(blueskySlides({ posts, hitPageCap: false })).slice(0, 2)).toEqual([
    ['Posts', 0, 'and 1 reply'],
    ['Likes received', 3, 'and 0 reposts'],
  ])
})

test('a posts-only year says it had no replies', () => {
  const posts = [post('2026-03-04T12:00:00')]
  expect(summary(blueskySlides({ posts, hitPageCap: false }))[0]).toEqual([
    'Posts',
    1,
    'and 0 replies',
  ])
})

test('with no likes or reposts there is no likes slide and no top post', () => {
  const posts = [post('2026-03-04T12:00:00'), post('2026-03-05T12:00:00', { reply: true })]
  const titles = blueskySlides({ posts, hitPageCap: false }).map((s) => s.title)
  expect(titles).not.toContain('Likes received')
  expect(titles).not.toContain('Likes on your top post')
})

test('reposts with no likes still get the likes slide, but no top post', () => {
  const posts = [post('2026-03-04T12:00:00', { reposts: 2 })]
  expect(summary(blueskySlides({ posts, hitPageCap: false })).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 0, 'and 2 reposts'],
  ])
})

test('with no hashtags there is no hashtag slide', () => {
  const posts = [post('2026-03-04T12:00:00', { likes: 1 })]
  expect(blueskySlides({ posts, hitPageCap: false }).map((s) => s.title)).not.toContain(
    'Top hashtags',
  )
})

test('the top post text is cut to 100 characters, with its spacing run together', () => {
  const long = `New in beta:\n\nthe moderation inbox. ${'word '.repeat(30)}`
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text: long, likes: 9 })],
    hitPageCap: false,
  })
  const detail = slides.find((s) => s.title === 'Likes on your top post')
  expect(detail).toMatchObject({ value: 9 })
  const text = detail?.kind === 'stat' ? (detail.detail ?? '') : ''
  expect([...text]).toHaveLength(100)
  expect(text).toMatch(/^New in beta: the moderation inbox\. word word .*…$/)
})

test('a cut never splits an emoji made of several code points', () => {
  const family = '👨‍👩‍👧'
  const slides = blueskySlides({
    posts: [
      post('2026-03-04T12:00:00', { text: `${'a'.repeat(98)}${family.repeat(3)}`, likes: 1 }),
    ],
    hitPageCap: false,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    detail: `${'a'.repeat(98)}${family}…`,
  })
})

test('a cut never splits an emoji in two', () => {
  const text = `${'a'.repeat(98)}👇👇👇`
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text, likes: 1 })],
    hitPageCap: false,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    detail: `${'a'.repeat(98)}👇…`,
  })
})

test('a top post with no text says so', () => {
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text: ' \n', likes: 4 })],
    hitPageCap: false,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    detail: '(no text)',
  })
})

test('a capped read says the counts are at least, and what the other slides cover', () => {
  expect(summary(blueskySlides({ posts: year, hitPageCap: true }))).toEqual([
    ['Posts', 3, 'and 3 replies, at least'],
    ['Likes received', 15792, 'and 1,514 reposts, at least'],
    ['Likes on your top post', 7997, "That's just science"],
    ['Top hashtags', ['#bluesky 2 of your latest 6 posts', '#release 1 of your latest 6 posts']],
    ['Busiest month', 'November', 'In your latest 6 posts'],
    ['Late-night posts', 1, 'Made between midnight and 4am, in your latest 6 posts'],
    ['Busiest day', 'Thursday, November 19', '3 posts, in your latest 6 posts'],
    ['Longest streak', '3 days', 'of posts in a row, in your latest 6 posts'],
  ])
})

test('a year with no posts or replies gives no slides', () => {
  expect(blueskySlides({ posts: [], hitPageCap: false })).toEqual([])
})

type Reply = { status: number; body?: unknown; raw?: string } | 'offline'

function stubFetch(answer: (url: URL, call: number) => Reply) {
  const calls: { url: string; init: RequestInit }[] = []
  const get = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const reply = answer(new URL(url), calls.length - 1)
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(reply.raw ?? JSON.stringify(reply.body ?? {}), { status: reply.status })
  }
  return { get, calls }
}

const pagedFeed = (...pages: unknown[][]) =>
  stubFetch((_, call) => ({
    status: 200,
    body: bskyPage(pages[call] ?? [], call < pages.length - 1 ? `cursor-${call + 1}` : undefined),
  }))

const handle = (raw: string) => {
  const h = parseHandle(raw)
  assert(h)
  return h
}

const api = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed'
const firstPage = `${api}?actor=bsky.app&filter=posts_with_replies&limit=100`

const oneYear = [
  bskyRepost('2026-12-01T18:43:50.940Z'),
  bskyPost('2026-11-28T17:58:10.156Z', { tags: ['Bluesky'] }),
  bskyPost('2026-11-19T21:39:02.924Z', { reply: true, likeCount: 1504, repostCount: 74 }),
  bskyPost('2026-11-19T18:33:36.813Z', {
    text: 'v1.138 is live!',
    likeCount: 2901,
    repostCount: 381,
  }),
  bskyPost('2026-03-04T02:00:00.000Z', { likeCount: 0, repostCount: 0, tags: ['bluesky', 'art'] }),
  bskyPost('2025-12-31T23:59:59.999Z', { likeCount: 99999 }),
]

test("a lookup reads the account's own posts and replies for the year from one feed page", async () => {
  const { get, calls } = pagedFeed(oneYear)
  const slides = await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(calls.map((c) => c.url)).toEqual([firstPage])
  expect(summary(slides)).toEqual([
    ['Posts', 3, 'and 1 reply'],
    ['Likes received', 12402, 'and 970 reposts'],
    ['Likes on your top post', 7997, "That's just science 👇"],
    ['Top hashtags', ['#bluesky 2 posts', '#art 1 posts']],
    ['Busiest month', 'November', undefined],
    ['Late-night posts', 1, 'Made between midnight and 4am'],
  ])
})

test("reposts and other authors' posts are left out, whatever their dates, likes and hashtags", async () => {
  const { get } = pagedFeed([
    bskyPost('2026-05-01T12:00:00.000Z', { likeCount: 3, repostCount: 0 }),
    bskyRepost('2026-04-01T12:00:00.000Z'),
    bskyStrayPost('2026-03-01T12:00:00.000Z'),
  ])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get)).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 3, 'and 0 reposts'],
  ])
})

test("another author's opt-out label on a repost doesn't stop the account's wrap", async () => {
  const { get } = pagedFeed([
    bskyRepost('2026-06-01T12:00:00.000Z'),
    bskyPost('2026-05-01T12:00:00.000Z'),
  ])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get)).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 7997, 'and 515 reposts'],
  ])
})

test("the account is the one with the typed handle, even when another author's post comes first", async () => {
  const { get } = pagedFeed([
    bskyStrayPost('2026-06-01T12:00:00.000Z'),
    bskyPost('2026-05-01T12:00:00.000Z', { likeCount: 3, repostCount: 0 }),
  ])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get)).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 3, 'and 0 reposts'],
  ])
})

test("another author's post from before the year neither ends paging nor needs a readable record", async () => {
  const stray = bskyStrayPost('2025-06-01T12:00:00.000Z')
  const { get, calls } = pagedFeed(
    [
      bskyPost('2026-11-01T12:00:00.000Z'),
      { post: { ...stray.post, record: { ...stray.post.record, createdAt: 'yesterday' } } },
    ],
    [bskyPost('2026-10-01T12:00:00.000Z')],
  )
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get))[0]).toEqual([
    'Posts',
    2,
    'and 0 replies',
  ])
  expect(calls).toHaveLength(2)
})

const unlabelled = <T extends { post: { author: object } }>(item: T) => ({
  ...item,
  post: { ...item.post, author: { ...item.post.author, labels: [] } },
})

const handled = <T extends { post: { author: object } }>(item: T, handle: string) => ({
  ...item,
  post: { ...item.post, author: { ...item.post.author, handle } },
})

test('a handle Bluesky serves in mixed case still matches the typed handle', async () => {
  const { get } = pagedFeed([handled(bskyPost('2026-11-01T12:00:00.000Z'), 'Bsky.App')])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get))[0]).toEqual([
    'Posts',
    1,
    'and 0 replies',
  ])
})

test('a feed whose author Bluesky shows as handle.invalid stops after one request with a message that says so', async () => {
  const { get, calls } = pagedFeed(
    [handled(bskyPost('2026-11-01T12:00:00.000Z'), 'handle.invalid')],
    [handled(bskyPost('2026-10-01T12:00:00.000Z'), 'handle.invalid')],
  )
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "Bluesky didn't confirm that bsky.app is this account's handle right now. Try again later.",
  )
  expect(calls).toHaveLength(1)
})

test.each([
  ["another author's unlabelled post", unlabelled(bskyStrayPost('2026-12-01T12:00:00.000Z'))],
  ['a repost whose reposter carries no labels', bskyRepost('2026-12-01T12:00:00.000Z')],
])('the opt-out is read from the account even when the first item is %s', async (_, first) => {
  const { get } = pagedFeed([first, bskyPost('2026-11-01T12:00:00.000Z', { labels: [bskyOptOut] })])
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "bsky.app asked Bluesky to hide their posts from people who aren't signed in",
  )
})

test('an opt-out label seen only on a later page still stops the wrap', async () => {
  const { get } = pagedFeed(
    [bskyPost('2026-11-01T12:00:00.000Z')],
    [bskyPost('2026-10-01T12:00:00.000Z', { labels: [bskyOptOut] })],
  )
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "asked Bluesky to hide their posts from people who aren't signed in",
  )
})

test("the year runs from the viewer's midnight on Jan 1 to the next, and paging stops there", async () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const inLA = (local: string) => new Date(local).toISOString()
    const { get, calls } = pagedFeed(
      [
        bskyPost(inLA('2027-01-01T00:30'), { likeCount: 1 }),
        bskyPost(inLA('2026-12-31T21:00'), { likeCount: 10 }),
        bskyPost(inLA('2026-01-01T00:30'), { likeCount: 100 }),
        bskyPost(inLA('2025-12-31T23:30'), { likeCount: 1000 }),
      ],
      [bskyPost('2025-06-01T12:00:00.000Z')],
    )
    const slides = await fetchBluesky(handle('bsky.app'), 2026, get)
    expect(calls).toHaveLength(1)
    expect(slides.find((s) => s.title === 'Likes received')).toMatchObject({ value: 110 })
    expect(slides.find((s) => s.title === 'Late-night posts')).toMatchObject({ value: 1 })
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('paging sends back the cursor Bluesky gave, and stops at the first page that reaches the year before', async () => {
  const { get, calls } = pagedFeed(
    [bskyPost('2026-11-01T12:00:00.000Z'), bskyRepost('2025-01-01T12:00:00.000Z')],
    [bskyPost('2026-06-01T12:00:00.000Z'), bskyPost('2025-12-30T12:00:00.000Z')],
    [bskyPost('2025-06-01T12:00:00.000Z')],
  )
  const slides = await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(calls.map((c) => c.url)).toEqual([firstPage, `${firstPage}&cursor=cursor-1`])
  expect(summary(slides)[0]).toEqual(['Posts', 2, 'and 0 replies'])
})

test('paging stops when Bluesky sends no cursor', async () => {
  const { get, calls } = pagedFeed(
    [bskyPost('2026-11-01T12:00:00.000Z')],
    [bskyPost('2026-10-01T12:00:00.000Z')],
  )
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get))[0]).toEqual([
    'Posts',
    2,
    'and 0 replies',
  ])
  expect(calls).toHaveLength(2)
})

test('a cursor is URL-encoded, so it carries no parameter of its own', async () => {
  const { get, calls } = stubFetch((_, call) => ({
    status: 200,
    body: bskyPage(
      [bskyPost('2026-11-01T12:00:00.000Z')],
      call ? undefined : '2026-10-16T03:11:35.998Z&actor=x',
    ),
  }))
  await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(new URL(calls[1]?.url ?? '').searchParams.getAll('actor')).toEqual(['bsky.app'])
  expect(new URL(calls[1]?.url ?? '').searchParams.get('cursor')).toBe(
    '2026-10-16T03:11:35.998Z&actor=x',
  )
})

test('a busy year reads at most 20 pages, one at a time, and says the counts are at least', async () => {
  let inFlight = 0
  let most = 0
  const pages = Array.from({ length: 25 }, (_, i) => [
    bskyPost(new Date(Date.UTC(2026, 11, 20 - i * 0.5)).toISOString(), {
      likeCount: 1,
      repostCount: 0,
    }),
  ])
  const served = pagedFeed(...pages)
  const get = async (url: string, init: RequestInit) => {
    most = Math.max(most, ++inFlight)
    await new Promise((resolve) => setTimeout(resolve, 0))
    inFlight--
    return served.get(url, init)
  }
  const slides = await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(served.calls).toHaveLength(20)
  expect(most).toBe(1)
  expect(summary(slides).slice(0, 2)).toEqual([
    ['Posts', 20, 'and 0 replies, at least'],
    ['Likes received', 20, 'and 0 reposts, at least'],
  ])
  expect(slides.find((s) => s.title === 'Busiest month')).toMatchObject({
    detail: 'In your latest 20 posts',
  })
})

test('a 20th page with no cursor is a whole year, not a capped one', async () => {
  const pages = Array.from({ length: 20 }, (_, i) => [
    bskyPost(new Date(Date.UTC(2026, 11, 20 - i)).toISOString(), { likeCount: 1, repostCount: 0 }),
  ])
  const { get } = pagedFeed(...pages)
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get))[0]).toEqual([
    'Posts',
    20,
    'and 0 replies',
  ])
})

test('every request sends no credentials, skips the cache, refuses redirects and has a deadline', async () => {
  const { get, calls } = pagedFeed(
    [bskyPost('2026-11-01T12:00:00.000Z')],
    [bskyPost('2026-10-01T12:00:00.000Z')],
  )
  await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(calls).toHaveLength(2)
  for (const { init } of calls) {
    expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' })
    expect(init.method ?? 'GET').toBe('GET')
    expect(init.body).toBeUndefined()
    expect(init.headers).toBeUndefined()
    expect(init.signal).toBeInstanceOf(AbortSignal)
  }
})

test('every URL a lookup requests is the feed path, carrying only the handle, filter, limit and cursor', async () => {
  const pages = Array.from({ length: 25 }, (_, i) => [
    bskyPost(new Date(Date.UTC(2026, 11, 20 - i)).toISOString()),
  ])
  const { get, calls } = pagedFeed(...pages)
  await fetchBluesky(handle('@Bsky.App'), 2026, get)
  const allowed: Record<string, RegExp> = {
    actor: /^bsky\.app$/,
    filter: /^posts_with_replies$/,
    limit: /^100$/,
    cursor: /^cursor-\d+$/,
  }
  expect(calls).toHaveLength(20)
  for (const { url } of calls) {
    const u = new URL(url)
    expect(`${u.origin}${u.pathname}`).toBe(api)
    expect(u.hash).toBe('')
    expect(u.searchParams.get('actor')).toBe('bsky.app')
    expect(u.searchParams.get('filter')).toBe('posts_with_replies')
    expect(u.searchParams.get('limit')).toBe('100')
    for (const [key, value] of u.searchParams) {
      expect(Object.keys(allowed)).toContain(key)
      expect(value).toMatch(allowed[key] ?? /^$/)
    }
  }
})

test('an unknown handle is reported by name', async () => {
  const { get } = stubFetch(() => ({ status: 400, body: bskyNotFound }))
  await expect(fetchBluesky(handle('nobody.bsky.social'), 2026, get)).rejects.toThrow(
    'No Bluesky account named nobody.bsky.social. Check the spelling.',
  )
})

test('an account with no posts or replies in the year is told so', async () => {
  const { get } = pagedFeed([
    bskyRepost('2026-06-01T12:00:00.000Z'),
    bskyPost('2025-06-01T12:00:00.000Z'),
  ])
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    'No Bluesky posts or replies by bsky.app in 2026.',
  )
})

test('an account with nothing in its feed is told it has no posts', async () => {
  const { get } = pagedFeed([])
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    'No Bluesky posts or replies by bsky.app in 2026.',
  )
})

test('an account labelled !no-unauthenticated gets no wrap, and no further page is read', async () => {
  const { get, calls } = pagedFeed(
    [bskyPost('2026-11-01T12:00:00.000Z', { labels: [bskyOptOut] })],
    [bskyPost('2026-10-01T12:00:00.000Z', { labels: [bskyOptOut] })],
  )
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "bsky.app asked Bluesky to hide their posts from people who aren't signed in, so there's no wrap.",
  )
  expect(calls).toHaveLength(1)
})

test('the opt-out label is honored when it shows only on the reposter, with no post of their own read', async () => {
  const repost = bskyRepost('2026-11-01T12:00:00.000Z')
  const { get } = pagedFeed([
    { ...repost, reason: { ...repost.reason, by: { ...repost.reason.by, labels: [bskyOptOut] } } },
  ])
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "asked Bluesky to hide their posts from people who aren't signed in",
  )
})

test.each([
  [
    429,
    { error: 'RateLimitExceeded' },
    'Bluesky limits lookups, and the limit is used up. Try again in a few minutes.',
  ],
  [
    400,
    { error: 'InvalidRequest', message: 'Invalid app.bsky.feed.getAuthorFeed params' },
    'Bluesky answered with error 400. Try again later.',
  ],
  [400, '<html>Bad Request</html>', 'Bluesky answered with error 400. Try again later.'],
  [502, { error: 'UpstreamFailure' }, 'Bluesky answered with error 502. Try again later.'],
])('a %i (%j) is reported', async (status, body, message) => {
  const { get } = stubFetch(() =>
    typeof body === 'string' ? { status, raw: body } : { status, body },
  )
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(message)
})

test('a network failure says Bluesky could not be reached', async () => {
  const { get } = stubFetch(() => 'offline')
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "Couldn't reach Bluesky. Check your connection and try again.",
  )
})

test('an answer that is not JSON is reported as unreadable, not as a parser error', async () => {
  const { get } = stubFetch(() => ({ status: 200, raw: '<html>Error</html>' }))
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "Bluesky sent an answer this page can't read. Try again later.",
  )
})

const own = bskyPost('2026-11-01T12:00:00.000Z')
const withPost = (post: Record<string, unknown>) => ({ post: { ...own.post, ...post } })
const withRecord = (record: Record<string, unknown>) =>
  withPost({ record: { ...own.post.record, ...record } })

test.each([
  ['a page that is not an object', [own]],
  ['a page whose feed is not a list', { feed: {} }],
  ['a cursor that is not text', { feed: [own], cursor: 5 }],
  ['an item that is not an object', bskyPage([null])],
  ['an item without a post', bskyPage([{}])],
  ['a post without an author', bskyPage([withPost({ author: undefined })])],
  [
    'an author without a handle',
    bskyPage([withPost({ author: { did: own.post.author.did, labels: [] } })]),
  ],
  ['an author without a DID', bskyPage([withPost({ author: { handle: 'bsky.app', labels: [] } })])],
  [
    'labels that are not a list',
    bskyPage([withPost({ author: { ...own.post.author, labels: {} } })]),
  ],
  [
    'a repost without its reposter',
    bskyPage([
      {
        ...bskyRepost('2026-11-01T12:00:00.000Z'),
        reason: { $type: 'app.bsky.feed.defs#reasonRepost' },
      },
    ]),
  ],
  ['a post without a record', bskyPage([withPost({ record: undefined })])],
  ['a post without text', bskyPage([withRecord({ text: undefined })])],
  ['a post with no date', bskyPage([withRecord({ createdAt: undefined })])],
  ['a post with a date that is not ISO', bskyPage([withRecord({ createdAt: 'yesterday' })])],
  ['a post with an impossible date', bskyPage([withRecord({ createdAt: '2026-13-45T99:00:00Z' })])],
  ['a post with a date as a number', bskyPage([withRecord({ createdAt: 1796083200000 })])],
  ['facets that are not a list', bskyPage([withRecord({ facets: {} })])],
  ['a facet whose features are not a list', bskyPage([withRecord({ facets: [{ features: {} }] })])],
  [
    'a hashtag with no text',
    bskyPage([withRecord({ facets: [{ features: [{ $type: 'app.bsky.richtext.facet#tag' }] }] })]),
  ],
  ['a like count in text', bskyPage([withPost({ likeCount: '12' })])],
  ['a negative repost count', bskyPage([withPost({ repostCount: -1 })])],
])('%s is reported as an answer the page cannot read', async (_, body) => {
  const { get } = stubFetch(() => ({ status: 200, body }))
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    "Bluesky sent an answer this page can't read. Try again later.",
  )
})

test('a read that hits the page cap with nothing from the year says how far it got, and that no wrap is possible', async () => {
  const pages = Array.from({ length: 25 }, (_, i) => [
    bskyPost(new Date(Date.UTC(2027, 11, 20 - i)).toISOString()),
  ])
  const { get, calls } = pagedFeed(...pages)
  await expect(fetchBluesky(handle('bsky.app'), 2026, get)).rejects.toThrow(
    new Error(
      "bsky.app's latest 2,000 feed items don't reach back to 2026. An account this busy can't be wrapped for 2026.",
    ),
  )
  expect(calls).toHaveLength(20)
})

test('an item with a reason other than a repost, such as a pin, is skipped rather than failing the lookup', async () => {
  const { get } = pagedFeed([
    { ...bskyPost('2026-06-01T12:00:00.000Z'), reason: { $type: 'app.bsky.feed.defs#reasonPin' } },
    bskyPost('2026-05-01T12:00:00.000Z', { likeCount: 3, repostCount: 0 }),
  ])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get)).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 3, 'and 0 reposts'],
  ])
})

test('an empty hashtag, or one longer than the 64 characters Bluesky allows, is skipped', async () => {
  const { get } = pagedFeed([
    bskyPost('2026-05-01T12:00:00.000Z', { tags: ['', 'x'.repeat(65), 'y'.repeat(64)] }),
  ])
  const slides = await fetchBluesky(handle('bsky.app'), 2026, get)
  expect(slides.find((s) => s.title === 'Top hashtags')).toMatchObject({
    items: [{ label: `#${'y'.repeat(64)}`, count: 1 }],
  })
})

test('a post with no like or repost counts counts them as none', async () => {
  const { get } = pagedFeed([
    withPost({ likeCount: undefined, repostCount: undefined }),
    bskyPost('2026-10-01T12:00:00.000Z', { likeCount: 2, repostCount: 0 }),
  ])
  expect(summary(await fetchBluesky(handle('bsky.app'), 2026, get)).slice(0, 2)).toEqual([
    ['Posts', 2, 'and 0 replies'],
    ['Likes received', 2, 'and 0 reposts'],
  ])
})

test('a request Bluesky never answers gives up after 15 seconds and says it could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const calls: RequestInit[] = []
    const hangs = (_: string, init: RequestInit) => {
      calls.push(init)
      return new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      })
    }
    const lookup = expect(fetchBluesky(handle('bsky.app'), 2026, hangs)).rejects.toThrow(
      "Couldn't reach Bluesky. Check your connection and try again.",
    )
    await vi.advanceTimersByTimeAsync(14_999)
    expect(calls[0]?.signal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test('an answer whose body stalls past 15 seconds says Bluesky could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const stallsBody = async (_: string, init: RequestInit) =>
      new Response(
        new ReadableStream({
          start: (body) =>
            init.signal?.addEventListener('abort', () => body.error(init.signal?.reason)),
        }),
      )
    const lookup = expect(fetchBluesky(handle('bsky.app'), 2026, stallsBody)).rejects.toThrow(
      "Couldn't reach Bluesky. Check your connection and try again.",
    )
    await vi.advanceTimersByTimeAsync(15_000)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test("every URL a lookup requests is allowed by the build's connect-src", async () => {
  const pages = Array.from({ length: 3 }, (_, i) => [
    bskyPost(new Date(Date.UTC(2026, 11, 20 - i)).toISOString()),
  ])
  const { get, calls } = pagedFeed(...pages)
  await fetchBluesky(handle('bsky.app'), 2026, get)
  const sources = (/connect-src ([^;]*)/.exec(cspFor(undefined).join('; '))?.[1] ?? '').split(' ')
  const cspAllows = (url: string) => {
    const bare = url.split('?')[0] ?? url
    return sources.some((s) => (s.endsWith('/') ? bare.startsWith(s) : bare === s))
  }
  expect(calls).toHaveLength(3)
  expect(calls.map((c) => c.url).filter((u) => !cspAllows(u))).toEqual([])
})
