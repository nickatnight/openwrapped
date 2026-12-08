import { afterEach, expect, test } from 'vitest'

import { headline } from './fixtures'
import { type SampleName, sampleNames, sampleSlides } from './samples'

const titles = (name: SampleName) => sampleSlides(name).map((s) => s.title)

afterEach(() => {
  process.env.TZ = 'UTC'
})

test('there is a sample wrap for every service the page reads', () => {
  expect(sampleNames).toEqual([
    'Netflix',
    'Uber',
    'DoorDash',
    'Eventbrite',
    'Lyft',
    'GitHub',
    'GitLab',
    'Hacker News',
    'Bluesky',
  ])
})

test.each<[SampleName, string[]]>([
  [
    'Netflix',
    [
      'Hours watched',
      'Top shows',
      'Late-night sessions',
      'Favorite device',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'Uber',
    [
      'Rides taken',
      'Miles traveled',
      'Top cities',
      'Late-night rides',
      'Busiest day',
      'Longest streak',
      'Uber Eats orders',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'DoorDash',
    [
      'Orders placed',
      'Spent on food',
      'Top restaurants',
      'Most ordered',
      'Busiest month',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'Eventbrite',
    [
      'Events',
      'Spent on tickets',
      'Top venues',
      'Top organizers',
      'Busiest month',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'Lyft',
    [
      'Rides taken',
      'Time in a Lyft',
      'Top cities',
      'Longest ride',
      'Late-night rides',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'GitHub',
    [
      'Commits',
      'Pull requests',
      'Top repos',
      'Late-night commits',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'GitLab',
    [
      'Commits pushed',
      'Merge requests',
      'Top projects',
      'Busiest month',
      'Late-night pushes',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'Hacker News',
    [
      'Stories',
      'Points on your top story',
      'Comments',
      'Busiest month',
      'Late-night posts',
      'Busiest day',
      'Longest streak',
    ],
  ],
  [
    'Bluesky',
    [
      'Posts',
      'Likes received',
      'Likes on your top post',
      'Top hashtags',
      'Busiest month',
      'Late-night posts',
      'Busiest day',
      'Longest streak',
    ],
  ],
])('the %s sample shows every card a full year of that service makes', (name, expected) => {
  expect(titles(name)).toEqual(expected)
})

test('the samples hold the numbers the shipped sample cards show', () => {
  expect(headline(sampleSlides('Uber'), 'Rides taken')).toBe('86')
  expect(headline(sampleSlides('Netflix'), 'Late-night sessions')).toBe('23')
  expect(sampleSlides('DoorDash').find((s) => s.title === 'Top restaurants')).toMatchObject({
    items: [
      { label: 'Pho Ha', count: 14 },
      { label: 'Taqueria Sol', count: 9 },
      { label: 'Golden Wok', count: 6 },
    ],
  })
  expect(sampleSlides('Eventbrite').find((s) => s.title === 'Events')).toMatchObject({
    value: 24,
    detail: '4 free',
  })
  expect(sampleSlides('Eventbrite').find((s) => s.title === 'Top organizers')).toMatchObject({
    items: expect.arrayContaining([{ label: 'Salt & Co', count: 3 }]),
  })
  expect(headline(sampleSlides('Lyft'), 'Rides taken')).toBe('61')
  expect(sampleSlides('Hacker News').find((s) => s.title === 'Stories')).toMatchObject({
    value: 42,
    detail: 'for 1,318 points in all',
  })
  expect(sampleSlides('Bluesky').find((s) => s.title === 'Top hashtags')).toMatchObject({
    items: [
      { label: '#gardening', count: 24 },
      { label: '#sourdough', count: 17 },
      { label: '#birding', count: 11 },
    ],
  })
})

test("the Lyft sample's top five cities leave out its four airport pickups and its sixth city, Long Beach", () => {
  expect(sampleSlides('Lyft').find((s) => s.title === 'Top cities')).toMatchObject({
    items: [
      { label: 'Los Angeles', count: 26 },
      { label: 'Santa Monica', count: 12 },
      { label: 'Pasadena', count: 7 },
      { label: 'Burbank', count: 5 },
      { label: 'Glendale', count: 4 },
    ],
  })
  const longBeachRides = 3
  const airportPickups = 4
  expect(headline(sampleSlides('Lyft'), 'Rides taken')).toBe(
    String(26 + 12 + 7 + 5 + 4 + longBeachRides + airportPickups),
  )
})

// Kiritimati is 14 hours ahead with no DST; New York and Lord Howe (a 30-minute DST) skip an hour at night, where the late-night times fall.
test.each([
  ['Pacific/Kiritimati', -14 * 60],
  ['America/New_York', 5 * 60],
  ['Australia/Lord_Howe', -11 * 60],
])('a sample is the same in %s as in UTC, so its cards match the live sample', (zone, offset) => {
  const inUtc = sampleNames.map(sampleSlides)
  process.env.TZ = zone
  try {
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(offset)
    expect(sampleNames.map(sampleSlides)).toEqual(inUtc)
  } finally {
    process.env.TZ = 'UTC'
  }
})
