import { assert, expect, test, vi } from 'vitest'

import { cspFor } from '@/lib/csp'
import type { Slide } from '@/types/domain'

import { hnComment, hnPage, hnStory } from './fixtures'
import { type Activity, fetchHackerNews, hackerNewsSlides } from './hackernews'
import { parseHackerNewsHandle as parseHandle } from './handles'

test('a username is accepted with its letter case kept, since HN usernames are case-sensitive', () => {
  expect(parseHandle('dang')).toBe('dang')
  expect(parseHandle('DanG')).toBe('DanG')
  expect(parseHandle('tptacek')).toBe('tptacek')
  expect(parseHandle('a_b-c9')).toBe('a_b-c9')
  expect(parseHandle('-_')).toBe('-_')
})

test('one leading @ and surrounding spaces are dropped', () => {
  expect(parseHandle('  @pg ')).toBe('pg')
})

test('a username is 2 to 15 characters', () => {
  expect(parseHandle('ab')).toBe('ab')
  expect(parseHandle('a'.repeat(15))).toBe('a'.repeat(15))
  expect(parseHandle('a')).toBeUndefined()
  expect(parseHandle('a'.repeat(16))).toBeUndefined()
})

test.each(['', '   ', '@', '@@pg', 'p g', 'p.g', 'p/g', 'pg,author_dang', 'pg&tags=x', 'péter'])(
  '%j is not a Hacker News username',
  (raw) => {
    expect(parseHandle(raw)).toBeUndefined()
  },
)

const at = (local: string) => new Date(local)

const twoStories = [
  { at: at('2026-03-04T12:00:00'), title: 'Show HN: A wrap for your year', points: 120 },
  { at: at('2026-03-03T10:00:00'), title: 'Styling Graphviz with CSS', points: 2 },
]
const fourComments = [
  at('2026-03-04T10:00:00'),
  at('2026-03-04T11:00:00'),
  at('2026-03-02T01:30:00'),
  at('2026-05-01T09:00:00'),
]

const activity = (overrides: Partial<Activity> = {}): Activity => ({
  stories: { read: twoStories, total: 2 },
  comments: { read: fourComments, total: 4 },
  ...overrides,
})

const summary = (slides: Slide[]) =>
  slides.map((s) =>
    s.kind === 'stat'
      ? [s.title, s.value, s.detail]
      : [s.title, s.items.map((i) => `${i.label} ${i.count} ${s.unit}`)],
  )

test('a year of stories and comments gives stories, top story, comments, busiest month, late-night and fun-fact slides', () => {
  expect(summary(hackerNewsSlides(activity()))).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Points on your top story', 120, 'Show HN: A wrap for your year'],
    ['Comments', 4, undefined],
    ['Busiest month', 'March', undefined],
    ['Late-night posts', 1, 'Made between midnight and 4am'],
    ['Busiest day', 'Wednesday, March 4', '3 posts'],
    ['Longest streak', '3 days', 'of posts in a row'],
  ])
})

test('the busiest month lights its column and the timing slides are fun facts', () => {
  const slides = hackerNewsSlides(activity())
  expect(slides.find((s) => s.title === 'Busiest month')).toMatchObject({
    funFact: true,
    blocks: expect.arrayContaining([{ label: 'M', count: 5, highlight: true }]),
  })
  expect(slides.find((s) => s.title === 'Late-night posts')).toMatchObject({ funFact: true })
})

test('one story for one point is counted in the singular', () => {
  const stories = [{ at: at('2026-03-04T12:00:00'), title: 'Ask HN: Anyone?', points: 1 }]
  expect(hackerNewsSlides(activity({ stories: { read: stories, total: 1 } }))[0]).toMatchObject({
    title: 'Stories',
    value: 1,
    detail: 'for 1 point in all',
  })
})

test('a stories-only year still gets the timing slides, from its stories', () => {
  expect(summary(hackerNewsSlides(activity({ comments: { read: [], total: 0 } })))).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Points on your top story', 120, 'Show HN: A wrap for your year'],
    ['Busiest month', 'March', undefined],
    ['Late-night posts', 0, 'Made between midnight and 4am'],
  ])
})

test('a comments-only year has no story slides', () => {
  expect(summary(hackerNewsSlides(activity({ stories: { read: [], total: 0 } })))).toEqual([
    ['Comments', 4, undefined],
    ['Busiest month', 'March', undefined],
    ['Late-night posts', 1, 'Made between midnight and 4am'],
  ])
})

test('stories HN Search has no points for count as none, and with no points at all there is no top story', () => {
  const stories = [
    { at: at('2026-03-04T12:00:00'), title: 'A dead story', points: 0 },
    { at: at('2026-03-05T12:00:00'), title: 'Another', points: 0 },
  ]
  const slides = summary(hackerNewsSlides(activity({ stories: { read: stories, total: 2 } })))
  expect(slides[0]).toEqual(['Stories', 2, 'for 0 points in all'])
  expect(slides.map(([title]) => title)).not.toContain('Points on your top story')
})

test('when more stories exist than were read, the points say "at least"', () => {
  expect(
    hackerNewsSlides(activity({ stories: { read: twoStories, total: 6000 } }))[0],
  ).toMatchObject({
    title: 'Stories',
    value: 6000,
    detail: 'for at least 122 points in all',
  })
})

test('when more posts exist than were read, the timing slides say how many they cover', () => {
  const slides = summary(
    hackerNewsSlides(activity({ comments: { read: fourComments, total: 9000 } })),
  )
  expect(slides).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Points on your top story', 120, 'Show HN: A wrap for your year'],
    ['Comments', 9000, undefined],
    ['Busiest month', 'March', 'In your latest 6 of 9,002 posts'],
    ['Late-night posts', 1, 'Made between midnight and 4am, in your latest 6 of 9,002 posts'],
    ['Busiest day', 'Wednesday, March 4', '3 posts, in your latest 6 of 9,002 posts'],
    ['Longest streak', '3 days', 'of posts in a row, in your latest 6 of 9,002 posts'],
  ])
})

test('counts on a detail line are grouped like the big number above them', () => {
  const stories = { read: [{ ...twoStories[0], points: 25417 }] as typeof twoStories, total: 1450 }
  expect(hackerNewsSlides(activity({ stories }))[0]).toMatchObject({
    value: 1450,
    detail: 'for at least 25,417 points in all',
  })
})

test('a year with no stories or comments gives no slides', () => {
  expect(
    hackerNewsSlides({ stories: { read: [], total: 0 }, comments: { read: [], total: 0 } }),
  ).toEqual([])
})

type Reply = { status: number; body?: unknown; raw?: string } | 'offline'

function stubFetch(answer: (url: URL) => Reply) {
  const calls: { url: string; init: RequestInit }[] = []
  const get = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const reply = answer(new URL(url))
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(reply.raw ?? JSON.stringify(reply.body ?? {}), { status: reply.status })
  }
  return { get, calls }
}

const handle = (raw: string) => {
  const h = parseHandle(raw)
  assert(h)
  return h
}

const secondsAt = (local: string) => new Date(local).getTime() / 1000

const yearStart = Date.UTC(2026, 0, 1) / 1000
const yearEnd = Date.UTC(2027, 0, 1) / 1000
const december = Date.UTC(2026, 11, 1) / 1000

const fullPage = (newest: number, hit: (t: number) => unknown, nbHits = 9000) =>
  hnPage(
    Array.from({ length: 1000 }, (_, i) => hit(newest - i * 600)),
    nbHits,
  )

const hn = ({
  stories = [
    hnPage([
      hnStory(secondsAt('2026-03-04T12:00:00'), 120, 'Show HN: A wrap for your year'),
      hnStory(secondsAt('2026-03-03T10:00:00'), 2, 'Styling Graphviz with CSS'),
    ]),
  ] as unknown[],
  comments = [
    hnPage([
      hnComment(secondsAt('2026-05-01T09:00:00')),
      hnComment(secondsAt('2026-03-04T11:00:00')),
      hnComment(secondsAt('2026-03-04T10:00:00')),
      hnComment(secondsAt('2026-03-02T01:30:00')),
    ]),
  ] as unknown[],
  ever = hnPage([], 10723) as unknown,
} = {}) => {
  const served = { story: 0, comment: 0 }
  return stubFetch((url) => {
    const tags = url.searchParams.get('tags') ?? ''
    if (tags.startsWith('author_')) return { status: 200, body: ever }
    const kind = tags.startsWith('story,') ? 'story' : 'comment'
    const pages = kind === 'story' ? stories : comments
    return { status: 200, body: pages[served[kind]++] ?? hnPage([]) }
  })
}

const api = 'https://hn.algolia.com/api/v1/search_by_date'
const inYear = `created_at_i>=${yearStart},created_at_i<${yearEnd}`

test("a lookup asks HN Search for the year's stories and comments, nothing else", async () => {
  const { get, calls } = hn()
  const slides = await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(calls.map((c) => c.url).sort()).toEqual([
    `${api}?${new URLSearchParams({ tags: 'comment,author_tptacek', numericFilters: inYear, hitsPerPage: '1000', attributesToRetrieve: 'created_at_i', attributesToHighlight: 'none' })}`,
    `${api}?${new URLSearchParams({ tags: 'story,author_tptacek', numericFilters: inYear, hitsPerPage: '1000', attributesToRetrieve: 'title,points,created_at_i', attributesToHighlight: 'none' })}`,
  ])
  expect(summary(slides)).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Points on your top story', 120, 'Show HN: A wrap for your year'],
    ['Comments', 4, undefined],
    ['Busiest month', 'March', undefined],
    ['Late-night posts', 1, 'Made between midnight and 4am'],
    ['Busiest day', 'Wednesday, March 4', '3 posts'],
    ['Longest streak', '3 days', 'of posts in a row'],
  ])
})

test('the year filter is URL-encoded, since HN Search refuses a raw < or >', async () => {
  const { get, calls } = hn()
  await fetchHackerNews(handle('tptacek'), 2026, get)
  for (const { url } of calls) expect(url).not.toMatch(/[<>]/)
})

test('the username is sent with the letter case typed', async () => {
  const { get, calls } = hn()
  await fetchHackerNews(handle('DanG'), 2026, get)
  expect(calls.map((c) => new URL(c.url).searchParams.get('tags')).sort()).toEqual([
    'comment,author_DanG',
    'story,author_DanG',
  ])
})

test("post times arrive as UTC seconds and are read on the viewer's clock", async () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const laOneThirty = Date.UTC(2026, 2, 2, 9, 30) / 1000
    const laTwoThirty = Date.UTC(2026, 2, 2, 10, 30) / 1000
    const laPreviousEvening = Date.UTC(2026, 2, 2, 1, 30) / 1000
    const { get } = hn({
      stories: [hnPage([])],
      comments: [
        hnPage([hnComment(laTwoThirty), hnComment(laOneThirty), hnComment(laPreviousEvening)]),
      ],
    })
    const slides = await fetchHackerNews(handle('tptacek'), 2026, get)
    expect(slides.find((s) => s.title === 'Late-night posts')).toMatchObject({ value: 2 })
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('every request sends no credentials, skips the cache, refuses redirects and has a deadline', async () => {
  const { get, calls } = hn({ stories: [hnPage([])], comments: [hnPage([])] })
  await expect(fetchHackerNews(handle('tptacek'), 2026, get)).rejects.toThrow()
  expect(calls).toHaveLength(3)
  for (const { init } of calls) {
    expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' })
    expect(init.signal).toBeInstanceOf(AbortSignal)
  }
})

test('a username with no posts ever is reported as unknown, naming the case rule', async () => {
  const { get, calls } = hn({ stories: [hnPage([])], comments: [hnPage([])], ever: hnPage([], 0) })
  await expect(fetchHackerNews(handle('Nobody_Here'), 2026, get)).rejects.toThrow(
    'No Hacker News user named Nobody_Here. Usernames are case-sensitive, so check the capitals.',
  )
  expect(calls[2]?.url).toBe(`${api}?tags=author_Nobody_Here&hitsPerPage=0`)
})

test('a user with posts in other years is told this year has none', async () => {
  const { get } = hn({ stories: [hnPage([])], comments: [hnPage([])] })
  await expect(fetchHackerNews(handle('pg'), 2026, get)).rejects.toThrow(
    'No Hacker News stories or comments by pg in 2026.',
  )
})

test('a year with activity makes no third request', async () => {
  const { get, calls } = hn({ stories: [hnPage([])] })
  expect(summary(await fetchHackerNews(handle('tptacek'), 2026, get))[0]).toEqual([
    'Comments',
    4,
    undefined,
  ])
  expect(calls).toHaveLength(2)
})

test('a story HN Search gives null points for counts as none', async () => {
  const { get } = hn({
    stories: [hnPage([hnStory(secondsAt('2026-03-04T12:00:00'), null), hnStory(december, 7)])],
  })
  const slides = await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(summary(slides).slice(0, 2)).toEqual([
    ['Stories', 2, 'for 7 points in all'],
    [
      'Points on your top story',
      7,
      'Confusion Attacks: Exploiting Hidden Semantic Ambiguity in Apache HTTP Server',
    ],
  ])
})

const numericFilters = (url: string) => new URL(url).searchParams.get('numericFilters')
const commentCalls = (calls: { url: string }[]) =>
  calls.filter((c) => new URL(c.url).searchParams.get('tags')?.startsWith('comment,'))

test('after a full page, the next request reads from its oldest second down, a post seen twice counts once, and a short page ends the stream', async () => {
  const first = fullPage(december, hnComment, 1500)
  const oldest = december - 999 * 600
  const { get, calls } = hn({
    comments: [
      first,
      hnPage([hnComment(oldest), hnComment(oldest, 'same-second'), hnComment(yearStart)], 1500),
    ],
  })
  const slides = await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(commentCalls(calls).map((c) => numericFilters(c.url))).toEqual([
    inYear,
    `created_at_i>=${yearStart},created_at_i<=${oldest}`,
  ])
  expect(slides.find((s) => s.title === 'Comments')).toMatchObject({ value: 1500 })
  expect(slides.find((s) => s.title === 'Busiest month')).toMatchObject({
    detail: 'In your latest 1,004 of 1,502 posts',
  })
})

test('a full page with no post not already read ends the stream rather than asking again', async () => {
  const page = fullPage(december, hnComment)
  const { get, calls } = hn({ comments: [page, page, page] })
  await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(commentCalls(calls)).toHaveLength(2)
})

test('a full page that holds every post the count promised ends the stream', async () => {
  const { get, calls } = hn({ comments: [fullPage(december, hnComment, 1000)] })
  await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(commentCalls(calls)).toHaveLength(1)
})

test('a heavy year reads at most 5 pages a stream, 10 requests in all, and says what the slides cover', async () => {
  const pages = (hit: (t: number) => unknown) =>
    Array.from({ length: 8 }, (_, i) => fullPage(december - i * 1000 * 600, hit))
  const { get, calls } = hn({
    stories: pages((t) => hnStory(t, 1)),
    comments: pages(hnComment),
  })
  const slides = await fetchHackerNews(handle('tptacek'), 2026, get)
  expect(calls).toHaveLength(10)
  expect(commentCalls(calls).map((c) => numericFilters(c.url))).toEqual(
    Array.from({ length: 5 }, (_, i) =>
      i === 0
        ? inYear
        : `created_at_i>=${yearStart},created_at_i<=${december - (i * 1000 - 1) * 600}`,
    ),
  )
  expect(summary(slides).slice(0, 4)).toEqual([
    ['Stories', 9000, 'for at least 5,000 points in all'],
    [
      'Points on your top story',
      1,
      'Confusion Attacks: Exploiting Hidden Semantic Ambiguity in Apache HTTP Server',
    ],
    ['Comments', 9000, undefined],
    ['Busiest month', expect.any(String), 'In your latest 10,000 of 18,000 posts'],
  ])
})

test('every URL a lookup requests is the search path, carrying only the username and the year', async () => {
  const many = Array.from({ length: 3 }, (_, i) => fullPage(december - i * 1000 * 600, hnComment))
  const lookups = [
    hn({ comments: many }),
    hn({ stories: [hnPage([])], comments: [hnPage([])], ever: hnPage([], 0) }),
  ]
  const allowed: Record<string, RegExp> = {
    tags: /^((story|comment),)?author_tptacek$/,
    numericFilters: new RegExp(`^created_at_i>=${yearStart},created_at_i<=?\\d+$`),
    hitsPerPage: /^(1000|0)$/,
    attributesToRetrieve: /^(title,points,created_at_i|created_at_i)$/,
    attributesToHighlight: /^none$/,
  }
  for (const { get, calls } of lookups) {
    await fetchHackerNews(handle('tptacek'), 2026, get).catch(() => undefined)
    for (const { url } of calls) {
      const u = new URL(url)
      expect(`${u.origin}${u.pathname}`).toBe(api)
      for (const [key, value] of u.searchParams) {
        expect(Object.keys(allowed)).toContain(key)
        expect(value).toMatch(allowed[key] ?? /./)
      }
    }
  }
})

test.each([
  [429, 'Hacker News Search limits lookups, and the limit is used up. Try again later.'],
  [403, 'Hacker News Search limits lookups, and the limit is used up. Try again later.'],
  [502, 'Hacker News Search answered with error 502. Try again later.'],
])('a %i is reported', async (status, message) => {
  const { get } = stubFetch(() => ({ status, body: { message: 'x' } }))
  await expect(fetchHackerNews(handle('tptacek'), 2026, get)).rejects.toThrow(message)
})

test('a network failure says Hacker News Search could not be reached', async () => {
  const { get } = stubFetch(() => 'offline')
  await expect(fetchHackerNews(handle('tptacek'), 2026, get)).rejects.toThrow(
    "Couldn't reach Hacker News Search. Check your connection and try again.",
  )
})

test('an answer that is not JSON is reported as unreadable, not as a parser error', async () => {
  const { get } = stubFetch(() => ({ status: 200, raw: '<html>Error</html>' }))
  await expect(fetchHackerNews(handle('tptacek'), 2026, get)).rejects.toThrow(
    "Hacker News Search sent an answer this page can't read. Try again later.",
  )
})

const story = hnStory(december)

test.each([
  ['a page that is not an object', { stories: [[story]] }],
  ['a page without a count', { stories: [{ ...hnPage([story]), nbHits: undefined }] }],
  ['a page with a negative count', { stories: [hnPage([story], -1)] }],
  ['a page whose hits are not a list', { stories: [{ ...hnPage([]), hits: {} }] }],
  ['a hit that is not an object', { comments: [hnPage([null])] }],
  ['a comment without a time', { comments: [hnPage([{ objectID: '1' }])] }],
  ['a comment without an id', { comments: [hnPage([{ created_at_i: december }])] }],
  [
    'a comment with a numeric id',
    { comments: [hnPage([{ created_at_i: december, objectID: 1 }])] },
  ],
  ['a comment with a time in text', { comments: [hnPage([{ created_at_i: '1796083200' }])] }],
  ['a comment with a fractional time', { comments: [hnPage([hnComment(1796083200.5)])] }],
  ['a story without a title', { stories: [hnPage([{ ...story, title: null }])] }],
  ['a story with points in text', { stories: [hnPage([{ ...story, points: '12' }])] }],
  ['a story without points', { stories: [hnPage([{ ...story, points: undefined }])] }],
  [
    'an unreadable answer to the any-posts-ever check',
    { stories: [hnPage([])], comments: [hnPage([])], ever: { hits: [] } },
  ],
])('%s is reported as an answer the page cannot read', async (_, streams) => {
  const { get } = hn(streams as Parameters<typeof hn>[0])
  await expect(fetchHackerNews(handle('tptacek'), 2026, get)).rejects.toThrow(
    "Hacker News Search sent an answer this page can't read. Try again later.",
  )
})

const hangsUntilAborted = (calls: RequestInit[]) => (_: string, init: RequestInit) => {
  calls.push(init)
  return new Promise<Response>((_, reject) => {
    if (init.signal?.aborted) reject(init.signal.reason)
    init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  })
}

test('a request HN Search never answers gives up after 15 seconds and says it could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const calls: RequestInit[] = []
    const lookup = expect(
      fetchHackerNews(handle('tptacek'), 2026, hangsUntilAborted(calls)),
    ).rejects.toThrow("Couldn't reach Hacker News Search. Check your connection and try again.")
    await vi.advanceTimersByTimeAsync(14_999)
    expect(calls[0]?.signal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test('an answer whose body stalls past 15 seconds says HN Search could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const stallsBody = async (_: string, init: RequestInit) =>
      new Response(
        new ReadableStream({
          start: (body) =>
            init.signal?.addEventListener('abort', () => body.error(init.signal?.reason)),
        }),
      )
    const lookup = expect(fetchHackerNews(handle('tptacek'), 2026, stallsBody)).rejects.toThrow(
      "Couldn't reach Hacker News Search. Check your connection and try again.",
    )
    await vi.advanceTimersByTimeAsync(15_000)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test('a failing stream stops the other: its request in flight is cancelled and no new page is asked for', async () => {
  const many = Array.from({ length: 3 }, (_, i) => fullPage(december - i * 1000 * 600, hnComment))
  const { get, calls } = hn({ comments: many })
  const failing = (url: string, init: RequestInit) =>
    url.includes('story%2C') ? Promise.resolve(new Response('{}', { status: 502 })) : get(url, init)
  await expect(fetchHackerNews(handle('tptacek'), 2026, failing)).rejects.toThrow(
    'Hacker News Search answered with error 502. Try again later.',
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(commentCalls(calls)).toHaveLength(1)
  expect(calls.every((c) => c.init.signal?.aborted)).toBe(true)
})

test("every URL a lookup requests is allowed by the build's connect-src", async () => {
  const many = Array.from({ length: 3 }, (_, i) => fullPage(december - i * 1000 * 600, hnComment))
  const lookups = [
    hn({ comments: many }),
    hn({ stories: [hnPage([])], comments: [hnPage([])], ever: hnPage([], 0) }),
  ]
  const sources = (/connect-src ([^;]*)/.exec(cspFor(undefined).join('; '))?.[1] ?? '').split(' ')
  const cspAllows = (url: string) => {
    const bare = url.split('?')[0] ?? url
    return sources.some((s) => (s.endsWith('/') ? bare.startsWith(s) : bare === s))
  }
  for (const { get, calls } of lookups) {
    await fetchHackerNews(handle('tptacek'), 2026, get).catch(() => undefined)
    expect(calls.length).toBeGreaterThan(0)
    expect(calls.map((c) => c.url).filter((u) => !cspAllows(u))).toEqual([])
  }
})
