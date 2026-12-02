import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { type Activity, hackerNewsSlides } from './hackernews'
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

const activity = (overrides: Partial<Activity> = {}): Activity => ({
  stories: [
    { at: at('2026-03-04T12:00:00'), title: 'Show HN: A wrap for your year', points: 120 },
    { at: at('2026-03-03T10:00:00'), title: 'Styling Graphviz with CSS', points: 2 },
  ],
  comments: [
    at('2026-03-04T10:00:00'),
    at('2026-03-04T11:00:00'),
    at('2026-03-02T01:30:00'),
    at('2026-05-01T09:00:00'),
  ],
  storyCount: 2,
  commentCount: 4,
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
    ['Top story', 120, 'Show HN: A wrap for your year'],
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
  expect(hackerNewsSlides(activity({ stories, storyCount: 1 }))[0]).toMatchObject({
    title: 'Stories',
    value: 1,
    detail: 'for 1 point in all',
  })
})

test('a stories-only year still gets the timing slides, from its stories', () => {
  expect(summary(hackerNewsSlides(activity({ comments: [], commentCount: 0 })))).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Top story', 120, 'Show HN: A wrap for your year'],
    ['Busiest month', 'March', undefined],
    ['Late-night posts', 0, 'Made between midnight and 4am'],
  ])
})

test('a comments-only year has no story slides', () => {
  expect(summary(hackerNewsSlides(activity({ stories: [], storyCount: 0 })))).toEqual([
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
  const slides = summary(hackerNewsSlides(activity({ stories })))
  expect(slides[0]).toEqual(['Stories', 2, 'for 0 points in all'])
  expect(slides.map(([title]) => title)).not.toContain('Top story')
})

test('when more stories exist than were read, the points say "at least"', () => {
  expect(hackerNewsSlides(activity({ storyCount: 6000 }))[0]).toMatchObject({
    title: 'Stories',
    value: 6000,
    detail: 'for at least 122 points in all',
  })
})

test('when more posts exist than were read, the timing slides say how many they cover', () => {
  const slides = summary(hackerNewsSlides(activity({ commentCount: 9000 })))
  expect(slides).toEqual([
    ['Stories', 2, 'for 122 points in all'],
    ['Top story', 120, 'Show HN: A wrap for your year'],
    ['Comments', 9000, undefined],
    ['Busiest month', 'March', 'In 6 of your 9002 posts'],
    ['Late-night posts', 1, 'Made between midnight and 4am, in 6 of your 9002 posts'],
    ['Busiest day', 'Wednesday, March 4', '3 posts, in 6 of your 9002 posts'],
    ['Longest streak', '3 days', 'of posts in a row, in 6 of your 9002 posts'],
  ])
})

test('a year with no stories or comments gives no slides', () => {
  expect(hackerNewsSlides({ stories: [], comments: [], storyCount: 0, commentCount: 0 })).toEqual(
    [],
  )
})
