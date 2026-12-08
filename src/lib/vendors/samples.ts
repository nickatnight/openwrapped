import Papa from 'papaparse'

import { year } from '@/lib/year'
import type { Slide } from '@/types/domain'

import { blueskySlides } from './bluesky'
import { githubSlides } from './github'
import { gitlabSlides } from './gitlab'
import { hackerNewsSlides } from './hackernews'
import { doordash, eventbrite, lyft, netflix, uber } from './parsers'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 48271) % 2147483647
    return s / 2147483647
  }
}

type Random = () => number

const pick = <T>(random: Random, items: readonly T[]) =>
  items[Math.floor(random() * items.length)] as T

function deal<T>(random: Random, counts: [T, number][]) {
  const items = counts.flatMap(([item, n]) => Array<T>(n).fill(item))
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j] as T, items[i] as T]
  }
  return items
}

const runInBusiestMonth = [10, 11, 12, 12, 12]

type Shape = { lateNight: number; busiestMonth: number }

function times(random: Random, count: number, { lateNight, busiestMonth }: Shape) {
  const months = [...Array(12).keys(), busiestMonth, busiestMonth]
  return Array.from({ length: count }, (_, i) => {
    const runDay = runInBusiestMonth[i - lateNight]
    const month = pick(random, months)
    const day = runDay ?? 1 + Math.floor(random() * new Date(year, month + 1, 0).getDate())
    const hour = i < lateNight ? Math.floor(random() * 4) : 17 + Math.floor(random() * 7)
    return new Date(
      year,
      runDay ? busiestMonth : month,
      day,
      hour,
      Math.floor(random() * 60),
      Math.floor(random() * 60),
    )
  }).sort((a, b) => a.getTime() - b.getTime())
}

const pad = (n: number) => String(n).padStart(2, '0')
const localStamp = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
const utcStamp = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ')
const clock = (seconds: number) =>
  [seconds / 3600, (seconds / 60) % 60, seconds % 60].map((n) => pad(Math.floor(n))).join(':')
const money = (random: Random, min: number, max: number) =>
  (min + random() * (max - min)).toFixed(2)

function netflixSample() {
  const random = seeded(1)
  const shows = deal(random, [
    ['Harbor Lights', 61],
    ['The Quiet Year', 44],
    ['Salt & Smoke', 37],
    ['Night Ferry', 29],
    ['Lumen', 22],
    ['Paper Moons', 17],
    ['The Long Table', 15],
    ['Orchard', 12],
  ])
  const devices = deal(random, [
    ['Smart TV', 150],
    ['iPhone', 59],
    ['Web Browser', 28],
  ])
  const rows = times(random, shows.length, { lateNight: 23, busiestMonth: 10 }).map((at, i) => {
    const length = 1500 + Math.floor(random() * 2700)
    return {
      'Profile Name': 'Sam',
      'Start Time': utcStamp(at),
      Duration: clock(length),
      Title: `${shows[i]}: Season ${1 + (i % 2)}: Episode ${1 + (i % 9)}`,
      'Supplemental Video Type': '',
      'Device Type': devices[i],
    }
  })
  const file = Papa.unparse(rows)
  return netflix({ 'ViewingActivity.csv': file }, year).slides
}

function uberSample() {
  const random = seeded(2)
  const cities = deal(random, [
    ['San Francisco', 52],
    ['Oakland', 19],
    ['Berkeley', 9],
    ['San Jose', 4],
    ['Sacramento', 2],
  ])
  const trips = times(random, cities.length, { lateNight: 7, busiestMonth: 11 }).map((at, i) => ({
    city_name: cities[i],
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'completed',
    begintrip_timestamp_local: localStamp(at),
    trip_distance_miles: (1.2 + random() * 11).toFixed(2),
    original_fare_local: money(random, 9, 38),
  }))
  const orders = times(random, 31, { lateNight: 4, busiestMonth: 1 }).flatMap((at, i) =>
    Array.from({ length: 1 + (i % 3) }, (_, item) => ({
      Restaurant_Name: pick(random, ['Noodle Bar', 'Taqueria Uno', 'Green Bowl']),
      Request_Time_Local: localStamp(at),
      Order_Status: 'completed',
      Item_Name: `Item ${item + 1}`,
      Order_Price: money(random, 18, 42),
      Currency: 'USD',
      Order_UUID: `order-${i}`,
    })),
  )
  return uber(
    {
      'rider_lifetime_trips-0.csv': Papa.unparse(trips),
      'eats_order_details-0.csv': Papa.unparse(orders),
    },
    year,
  ).slides
}

function doordashSample() {
  const random = seeded(3)
  const menus: Record<string, [string, string][]> = {
    'Pho Ha': [
      ['Pho Tai', '14.50'],
      ['Spring Rolls', '7.25'],
      ['Thai Iced Tea', '4.75'],
    ],
    'Taqueria Sol': [
      ['Carnitas Burrito', '12.00'],
      ['Chips and Salsa', '4.50'],
    ],
    'Golden Wok': [
      ['Orange Chicken', '13.25'],
      ['Fried Rice', '9.50'],
    ],
  }
  const stores = deal(random, [
    ['Pho Ha', 14],
    ['Taqueria Sol', 9],
    ['Golden Wok', 6],
  ])
  const rows = times(random, stores.length, { lateNight: 3, busiestMonth: 0 }).flatMap((at, i) => {
    const store = stores[i] ?? ''
    const menu = menus[store] ?? []
    return menu.slice(0, 1 + (i % menu.length)).map(([item, price], n) => ({
      ITEM: item,
      STORE_NAME: store,
      UNIT_PRICE: price,
      QUANTITY: n === 0 && i % 4 === 0 ? '2' : '1',
      CREATED_AT: `${utcStamp(at)}.000000000`,
    }))
  })
  return doordash({ 'consumer_order_details.csv': Papa.unparse(rows) }, year).slides
}

function eventbriteSample() {
  const random = seeded(7)
  const venues = deal(random, [
    ['The Lantern Room', 9],
    ['Harbor Hall', 6],
    ['Pier 9 Warehouse', 4],
    ['Old Town Square', 3],
    ['Riverside Stage', 2],
  ])
  const organizers = deal(random, [
    ['Tidewater Live', 8],
    ['Night Ferry Presents', 6],
    ['City Lanterns', 5],
    ['Salt &amp; Co', 3],
    ['Open Air Society', 2],
  ])
  const shows = ['Night Ferry', 'Lumen', 'Paper Moons', 'Harbor Lights']
  const kinds = ['Live', 'Late Show', 'Album Night', 'Supper Club']
  const orders = times(random, venues.length, { lateNight: 0, busiestMonth: 8 }).flatMap(
    (at, i) => {
      const free = i % 6 === 0
      const boughtAFriendsTicket = i % 8 === 3
      const order = {
        event_data: {
          event_name: `${pick(random, shows)} ${pick(random, kinds)}`,
          organizer: organizers[i],
          venue: venues[i],
          start_date: localStamp(at),
          end_date: localStamp(at),
        },
        gross: free ? '0.00' : money(random, 12, 55),
      }
      return boughtAFriendsTicket ? [order, { ...order, gross: money(random, 12, 40) }] : [order]
    },
  )
  return eventbrite({ 'Orders.json': JSON.stringify(orders) }, year).slides
}

function lyftSample() {
  const random = seeded(8)
  const airport = 'LAX Terminal 3, Zone C2'
  const pickups = deal(random, [
    ['Los Angeles, CA 90012', 26],
    ['Santa Monica, CA 90401', 12],
    ['Pasadena, CA 91101', 7],
    ['Burbank, CA 91502', 5],
    ['Glendale, CA 91203', 4],
    ['Long Beach, CA 90802', 3],
    [airport, 4],
  ])
  const rides = times(random, pickups.length, { lateNight: 6, busiestMonth: 6 }).map((at, i) => {
    const pickup = pickups[i] ?? airport
    const minutes = pickup === airport ? 35 + random() * 20 : 8 + random() * 27
    const country = pick(random, ['United States', 'USA', 'US'])
    return {
      status: 'finished',
      pickup_timestamp: `${utcStamp(at)} UTC`,
      pickup_address: pickup === airport ? pickup : `${100 + i} Harbor Way, ${pickup}, ${country}`,
      dropoff_timestamp: `${utcStamp(new Date(at.getTime() + minutes * 6e4))} UTC`,
    }
  })
  const charges = rides.map((r) => ({
    created_at: r.dropoff_timestamp,
    amount: money(random, 11, 42),
    currency: 'USD',
    payment_method: 'card',
  }))
  return lyft(
    {
      'passenger_rides.csv': Papa.unparse(rides),
      'payments_from_user.csv': Papa.unparse(charges),
    },
    year,
  ).slides
}

function githubSample() {
  const random = seeded(4)
  const repos = deal(random, [
    ['sam/tidal', 160],
    ['sam/dotfiles', 90],
    ['harbor/ferry-times', 70],
    ['sam/notes', 52],
    ['lumen/lumen', 40],
  ])
  const sample = times(random, repos.length, { lateNight: 31, busiestMonth: 2 }).map(
    (wallClock, i) => ({
      wallClock,
      repo: repos[i] ?? '',
    }),
  )
  return githubSlides({
    login: 'sam',
    commits: sample.length,
    sample,
    pulledTo: ['harbor/ferry-times', 'lumen/lumen'],
    pulls: 38,
    issues: 17,
  })
}

function gitlabSample() {
  const random = seeded(5)
  const projects = deal(random, [
    [1, 70],
    [2, 48],
    [3, 35],
    [4, 27],
  ])
  const pushes = times(random, projects.length, { lateNight: 12, busiestMonth: 4 }).map(
    (at, i) => ({
      at,
      project: projects[i] ?? 0,
      commits: 1 + Math.floor(random() * 4),
    }),
  )
  return gitlabSlides({
    pushes,
    projectNames: new Map([
      [1, 'tidal'],
      [2, 'ferry-times'],
      [3, 'harbor-docs'],
      [4, 'lumen'],
    ]),
    mergeRequests: 24,
    issues: 9,
    capped: { pushes: false, mergeRequests: false, issues: false },
  })
}

const topStory = 7
const storyPoints: Record<number, number> = { [topStory]: 412, [topStory + 1]: 26 }
const otherStoryPoints = 22

function hackerNewsSample() {
  const random = seeded(6)
  const stories = times(random, 42, { lateNight: 2, busiestMonth: 9 }).map((at, i) => ({
    at,
    title: i === topStory ? 'Show HN: A tide clock for your terminal' : `Story ${i + 1}`,
    points: storyPoints[i] ?? otherStoryPoints,
  }))
  const comments = times(random, 287, { lateNight: 19, busiestMonth: 9 })
  return hackerNewsSlides({
    stories: { read: stories, total: stories.length },
    comments: { read: comments, total: comments.length },
  })
}

const topPost = 40
const topPostText =
  'First tomatoes of the summer, grown on a fourth-floor balcony. Worth every trip up the stairs.'

function blueskySample() {
  const random = seeded(7)
  const tags = deal(random, [
    [['gardening'], 24],
    [['sourdough'], 17],
    [['birding'], 11],
    [[], 104],
  ])
  const posts = times(random, tags.length, { lateNight: 9, busiestMonth: 4 }).map((at, i) => ({
    at,
    text: i === topPost ? topPostText : `Post ${i + 1}`,
    likes: i === topPost ? 318 : Math.floor(random() * 40),
    reposts: i === topPost ? 27 : Math.floor(random() * 4),
    tags: tags[i] ?? [],
    reply: random() < 0.3,
  }))
  return blueskySlides({ posts, hitPageCap: false })
}

const samples = {
  Netflix: netflixSample,
  Uber: uberSample,
  DoorDash: doordashSample,
  Eventbrite: eventbriteSample,
  Lyft: lyftSample,
  GitHub: githubSample,
  GitLab: gitlabSample,
  'Hacker News': hackerNewsSample,
  Bluesky: blueskySample,
} satisfies Record<string, () => Slide[]>

export type SampleName = keyof typeof samples

export const sampleNames = Object.keys(samples) as SampleName[]

export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export const sampleSlides = (name: SampleName): Slide[] => samples[name]()
