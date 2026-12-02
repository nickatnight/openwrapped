import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { type Activity, blueskySlides } from './bluesky'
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
  'https://bsky.app/profile/name.example.org',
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
  expect(summary(blueskySlides({ posts: year, capped: false }))).toEqual([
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
  expect(blueskySlides({ posts, capped: false })).toContainEqual(
    expect.objectContaining({ title: 'Top hashtags', items: [{ label: '#art', count: 1 }] }),
  )
})

test('the busiest month lights its column and the timing slides are fun facts', () => {
  const slides = blueskySlides({ posts: year, capped: false })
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
  expect(summary(blueskySlides({ posts, capped: false })).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 1 reply'],
    ['Likes received', 1, 'and 1 repost'],
  ])
})

test('a replies-only year still gets the posts slide, its value 0', () => {
  const posts = [post('2026-03-04T12:00:00', { reply: true, likes: 3 })]
  expect(summary(blueskySlides({ posts, capped: false })).slice(0, 2)).toEqual([
    ['Posts', 0, 'and 1 reply'],
    ['Likes received', 3, 'and 0 reposts'],
  ])
})

test('a posts-only year says it had no replies', () => {
  const posts = [post('2026-03-04T12:00:00')]
  expect(summary(blueskySlides({ posts, capped: false }))[0]).toEqual(['Posts', 1, 'and 0 replies'])
})

test('with no likes or reposts there is no likes slide and no top post', () => {
  const posts = [post('2026-03-04T12:00:00'), post('2026-03-05T12:00:00', { reply: true })]
  const titles = blueskySlides({ posts, capped: false }).map((s) => s.title)
  expect(titles).not.toContain('Likes received')
  expect(titles).not.toContain('Likes on your top post')
})

test('reposts with no likes still get the likes slide, but no top post', () => {
  const posts = [post('2026-03-04T12:00:00', { reposts: 2 })]
  expect(summary(blueskySlides({ posts, capped: false })).slice(0, 2)).toEqual([
    ['Posts', 1, 'and 0 replies'],
    ['Likes received', 0, 'and 2 reposts'],
  ])
})

test('with no hashtags there is no hashtag slide', () => {
  const posts = [post('2026-03-04T12:00:00', { likes: 1 })]
  expect(blueskySlides({ posts, capped: false }).map((s) => s.title)).not.toContain('Top hashtags')
})

test('the top post text is cut to 100 characters, with its spacing run together', () => {
  const long = `New in beta:\n\nthe moderation inbox. ${'word '.repeat(30)}`
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text: long, likes: 9 })],
    capped: false,
  })
  const detail = slides.find((s) => s.title === 'Likes on your top post')
  expect(detail).toMatchObject({ value: 9 })
  const text = detail?.kind === 'stat' ? (detail.detail ?? '') : ''
  expect([...text]).toHaveLength(100)
  expect(text).toMatch(/^New in beta: the moderation inbox\. word word .*…$/)
})

test('a cut never splits an emoji in two', () => {
  const text = `${'a'.repeat(98)}👇👇👇`
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text, likes: 1 })],
    capped: false,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    detail: `${'a'.repeat(98)}👇…`,
  })
})

test('a top post with no text says so', () => {
  const slides = blueskySlides({
    posts: [post('2026-03-04T12:00:00', { text: ' \n', likes: 4 })],
    capped: false,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    detail: '(no text)',
  })
})

test('a capped read says the counts are at least, and what the other slides cover', () => {
  expect(summary(blueskySlides({ posts: year, capped: true }))).toEqual([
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
  expect(blueskySlides({ posts: [], capped: false })).toEqual([])
})
