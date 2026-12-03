import Papa from 'papaparse'

import { type Slide, year } from '../domain'
import { doordash } from './doordash'
import { githubSlides } from './github'
import { gitlabSlides } from './gitlab'
import { hackerNewsSlides } from './hackernews'
import { netflix } from './netflix'
import { uber } from './uber'

// A fixed seed, so every visitor and every remake of the sample cards gets the same year.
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

// Each count in `counts` becomes that many copies of its key, shuffled.
function deal<T>(random: Random, counts: [T, number][]) {
  const items = counts.flatMap(([item, n]) => Array<T>(n).fill(item))
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j] as T, items[i] as T]
  }
  return items
}

// Local wall-clock times, so the parsers (which read UTC or local times) give the same cards in every zone.
// The first `late` fall between midnight and 4am, the rest in the evening. `busy` is the month with three times
// the activity, and its 10th to 12th hold the next five, so the year has a busiest day and a streak of three.
const streak = [10, 11, 12, 12, 12]

function times(random: Random, count: number, late: number, busy: number) {
  const months = [...Array(12).keys(), busy, busy]
  return Array.from({ length: count }, (_, i) => {
    const fixed = streak[i - late]
    const month = pick(random, months)
    const day = fixed ?? 1 + Math.floor(random() * new Date(year, month + 1, 0).getDate())
    const hour = i < late ? Math.floor(random() * 4) : 17 + Math.floor(random() * 7)
    return new Date(
      year,
      fixed ? busy : month,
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
  const rows = times(random, shows.length, 23, 10).map((at, i) => {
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
  return netflix.wrap({ 'ViewingActivity.csv': file }, year).slides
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
  const trips = times(random, cities.length, 7, 11).map((at, i) => ({
    city_name: cities[i],
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'completed',
    begintrip_timestamp_local: localStamp(at),
    trip_distance_miles: (1.2 + random() * 11).toFixed(2),
    original_fare_local: money(random, 9, 38),
  }))
  const orders = times(random, 31, 4, 1).flatMap((at, i) =>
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
  return uber.wrap(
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
  const rows = times(random, stores.length, 3, 0).flatMap((at, i) => {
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
  return doordash.wrap({ 'consumer_order_details.csv': Papa.unparse(rows) }, year).slides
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
  const sample = times(random, repos.length, 31, 2).map((wallClock, i) => ({
    wallClock,
    repo: repos[i] ?? '',
  }))
  return githubSlides({ commits: sample.length, sample, pulls: 38, issues: 17 })
}

function gitlabSample() {
  const random = seeded(5)
  const projects = deal(random, [
    [1, 70],
    [2, 48],
    [3, 35],
    [4, 27],
  ])
  const pushes = times(random, projects.length, 12, 4).map((at, i) => ({
    at,
    project: projects[i] ?? 0,
    commits: 1 + Math.floor(random() * 4),
  }))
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

function hackerNewsSample() {
  const random = seeded(6)
  const stories = times(random, 42, 2, 9).map((at, i) => ({
    at,
    title: i === 7 ? 'Show HN: A tide clock for your terminal' : `Story ${i + 1}`,
    // 412 for the top story, 26 for one more and 22 for each of the other 40: 1,318 in all.
    points: i === 7 ? 412 : i === 8 ? 26 : 22,
  }))
  const comments = times(random, 287, 19, 9)
  return hackerNewsSlides({
    stories: { read: stories, total: stories.length },
    comments: { read: comments, total: comments.length },
  })
}

const samples = {
  Netflix: netflixSample,
  Uber: uberSample,
  DoorDash: doordashSample,
  GitHub: githubSample,
  GitLab: gitlabSample,
  'Hacker News': hackerNewsSample,
} satisfies Record<string, () => Slide[]>

export type SampleName = keyof typeof samples

export const sampleNames = Object.keys(samples) as SampleName[]

/** A full year for one service, made from a bundled sample export or activity by the real parser. */
export const sampleSlides = (name: SampleName): Slide[] => samples[name]()
