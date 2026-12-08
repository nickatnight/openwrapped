import Papa from 'papaparse'

import { formatStat, topLabel } from '@/lib/format'
import type { Slide } from '@/types/domain'

// shortcut: synthetic rows, written from memory of the Netflix export with unverified columns; check the columns against a real export before trusting the numbers, and never commit real export rows.
export const netflixCsv = `Profile Name,Start Time,Duration,Attributes,Title,Supplemental Video Type,Device Type,Bookmark,Latest Bookmark,Country
Sam,2026-03-01 02:10:00,01:00:00,,Stranger Things: Season 4: Chapter One,,Apple TV,01:00:00,01:00:00,US (United States)
Sam,2026-03-02 20:00:00,00:30:00,,Stranger Things: Season 4: Chapter Two,,Apple TV,00:30:00,00:30:00,US (United States)
Sam,2026-03-02 21:00:00,00:30:00,,The Bear: Season 1: System,,iPhone,00:30:00,00:30:00,US (United States)
Sam,2026-03-03 21:00:00,00:01:00,,Trailer Thing,TRAILER,iPhone,00:01:00,00:01:00,US (United States)
Sam,2025-12-31 21:00:00,02:00:00,,Old Show: Season 1: Pilot,,iPhone,02:00:00,02:00:00,US (United States)
`

export const netflixHouseholdCsv = `Profile Name,Start Time,Duration,Attributes,Title,Supplemental Video Type,Device Type,Bookmark,Latest Bookmark,Country
Sam,2026-03-01 02:10:00,01:00:00,,Stranger Things: Season 4: Chapter One,,Apple TV,01:00:00,01:00:00,US (United States)
Sam,2026-03-02 20:00:00,00:30:00,,Stranger Things: Season 4: Chapter Two,,Apple TV,00:30:00,00:30:00,US (United States)
Sam,2026-03-02 21:00:00,00:30:00,,The Bear: Season 1: System,,iPhone,00:30:00,00:30:00,US (United States)
Zed,2026-04-01 19:00:00,02:00:00,,Dark: Season 1: Secrets,,Smart TV,02:00:00,02:00:00,US (United States)
Zed,2026-04-02 19:00:00,01:30:00,,Dark: Season 1: Lies,,Smart TV,01:30:00,01:30:00,US (United States)
Zed,2026-04-03 19:00:00,00:45:00,,The Bear: Season 1: Hands,,Smart TV,00:45:00,00:45:00,US (United States)
Zed,2026-04-03 21:00:00,03:00:00,,Trailer Thing,TRAILER,Smart TV,03:00:00,03:00:00,US (United States)
,2026-05-01 20:00:00,00:20:00,,Wednesday: Season 1: Woe,,Web Browser,00:20:00,00:20:00,US (United States)
,2026-05-02 20:00:00,00:20:00,,Wednesday: Season 1: Child,,Web Browser,00:20:00,00:20:00,US (United States)
  ,2026-05-03 20:00:00,00:20:00,,Wednesday: Season 1: Friday,,Web Browser,00:20:00,00:20:00,US (United States)
Kim,2026-06-01 20:00:00,00:02:00,,Coming Soon,TRAILER,iPhone,00:02:00,00:02:00,US (United States)
Jo,2025-12-31 21:00:00,09:00:00,,Old Show: Season 1: Pilot,,iPhone,09:00:00,09:00:00,US (United States)
`

const csvOf = (header: string, rows: Record<string, string>[]) =>
  Papa.unparse(rows, { columns: header.split(',') })

const uberTripsHeader =
  'city_name,profile_type,currency_code,timezone,flow,product_type_name,global_product_name,request_timestamp_local,request_timestamp_utc,request_lat,request_lng,begintrip_timestamp_local,begintrip_timestamp_utc,begintrip_lat,begintrip_lng,dropoff_timestamp_local,dropoff_timestamp_utc,dropoff_lat,dropoff_lng,destination_lat,destination_lng,eta,surge_multiplier,is_surged,has_destination,begintrip_string,destination_string,is_pool_matched,request_to_begin_distance_miles,request_to_begin_duration_seconds,trip_distance_miles,trip_duration_seconds,status,is_completed,is_fare_split,is_flat_rate,is_cash_trip,client_app_version,client_device,promotion_local,promotion_usd,credits_local,credits_usd,has_client_upfront_fare,client_upfront_fare_local,client_upfront_fare_usd,original_fare_local,original_fare_usd,base_fare_local,base_fare_usd,surge_fare_local,surge_fare_usd,minimum_fare_roundup_local,minimum_fare_roundup_usd,per_mile_fare_local,per_mile_fare_usd,per_minute_fare_local,per_minute_fare_usd,cancellation_fee_local,cancellation_fee_usd,rounding_down_amount_local,rounding_down_amount_usd,service_fee_local,service_fee_usd,toll_amount_local,toll_amount_usd,booking_fee_local,booking_fee_usd,tip_amount_local_currency,tip_currency_code,payment_type,card_number,fare_distance_miles,fare_duration_minutes,concierge_source_type,wait_time_fare_local,wait_time_fare_usd,driver_cancellation_reason,is_multidestination,long_distance_surcharge_local,long_distance_surcharge_usd,ufp_type,cancellation_type,is_directed_dispatch_trip,wait_duration_minutes,is_scheduled_trip,is_airport_trip'

export const uberTrips = (rows: Record<string, string>[]) => csvOf(uberTripsHeader, rows)

export const badUberTrips = uberTrips([
  {
    status: 'completed',
    begintrip_timestamp_local: '2026-03-01 02:05:00',
    original_fare_local: '20.00',
    currency_code: '$',
  },
])

export const uberTripsCsv = uberTrips([
  {
    city_name: 'San Francisco',
    currency_code: '',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'completed',
    request_timestamp_local: '2026-03-01 01:20:00',
    begintrip_timestamp_local: '2026-03-01 01:30:00',
    trip_distance_miles: '4.6',
    original_fare_local: '20.00',
    client_upfront_fare_local: '21.00',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'P2P',
    product_type_name: 'uberX',
    status: 'completed',
    request_timestamp_local: '2026-04-01 17:55:00',
    begintrip_timestamp_local: '2026-04-01 18:05:00',
    trip_distance_miles: '3.0',
    original_fare_local: '',
    client_upfront_fare_local: '15.00',
  },
  {
    city_name: 'Oakland',
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberXL',
    status: 'completed',
    request_timestamp_local: '2026-05-01 18:00:00',
    begintrip_timestamp_local: '',
    trip_distance_miles: '2.5',
    original_fare_local: '12.50',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'rider_canceled',
    request_timestamp_local: '2026-05-02 18:00:00',
    original_fare_local: '5.00',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'driver_canceled',
    request_timestamp_local: '2026-05-03 02:00:00',
    original_fare_local: '5.00',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'unfulfilled',
    request_timestamp_local: '2026-05-04 03:00:00',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'UberEats',
    product_type_name: 'Courier',
    status: 'completed',
    request_timestamp_local: '2026-06-01 01:00:00',
    begintrip_timestamp_local: '2026-06-01 01:10:00',
    trip_distance_miles: '1.0',
    original_fare_local: '32.00',
  },
  {
    city_name: 'San Francisco',
    currency_code: 'USD',
    flow: 'UberX',
    product_type_name: 'uberX',
    status: 'completed',
    request_timestamp_local: '2025-06-01 19:00:00',
    begintrip_timestamp_local: '2025-06-01 19:05:00',
    trip_distance_miles: '9',
    original_fare_local: '40.00',
  },
])

const uberEatsHeader =
  'City_Name,Restaurant_Name,Request_Time_Local,Final_Delivery_Time_Local,Order_Status,Item_Name,Item_quantity,Customizations,Customization_Cost_Local,Special_Instructions,Item_Price,Order_Price,Currency,Order_UUID,Device_Type,Create_Timestamp,original_item_uuid,eater_cart_sku_unit_price_local,sku_cost_local,Sku_Price_Local,Sku_Price_Usd,Fulfillment_Type,Processed_Date,Customization_Details'

export const uberEats = (rows: Record<string, string>[]) => csvOf(uberEatsHeader, rows)

export const uberEatsCsv = uberEats([
  {
    Restaurant_Name: 'Taqueria Uno',
    Request_Time_Local: '2026-02-10 19:00:00',
    Order_Status: 'completed',
    Item_Name: 'Burrito',
    Item_quantity: '1',
    Item_Price: '12.00',
    Order_Price: '30.00',
    Currency: 'USD',
    Order_UUID: 'order-a',
  },
  {
    Restaurant_Name: 'Taqueria Uno',
    Request_Time_Local: '2026-02-10 19:00:00',
    Order_Status: 'completed',
    Item_Name: 'Tacos',
    Item_quantity: '2',
    Item_Price: '14.00',
    Order_Price: '30.00',
    Currency: 'USD',
    Order_UUID: 'order-a',
  },
  {
    Restaurant_Name: 'Taqueria Uno',
    Request_Time_Local: '2026-02-10 19:00:00',
    Order_Status: 'completed',
    Item_Name: 'Horchata',
    Item_quantity: '1',
    Item_Price: '4.00',
    Order_Price: '30.00',
    Currency: 'USD',
    Order_UUID: 'order-a',
  },
  {
    Restaurant_Name: 'Noodle Bar',
    Request_Time_Local: '2026-03-05 12:00:00',
    Order_Status: 'failed',
    Item_Name: 'Ramen',
    Item_quantity: '1',
    Item_Price: '12.00',
    Order_Price: '12.00',
    Currency: 'USD',
    Order_UUID: 'order-b',
  },
  {
    Restaurant_Name: 'Noodle Bar',
    Request_Time_Local: '2026-04-01 23:30:00',
    Order_Status: 'completed',
    Item_Name: 'Pho',
    Item_quantity: '1',
    Item_Price: '15.50',
    Order_Price: '15.50',
    Currency: 'USD',
    Order_UUID: 'order-c',
  },
  {
    Restaurant_Name: 'Noodle Bar',
    Request_Time_Local: '2025-12-31 20:00:00',
    Order_Status: 'completed',
    Item_Name: 'Pho',
    Item_quantity: '1',
    Item_Price: '99.00',
    Order_Price: '99.00',
    Currency: 'USD',
    Order_UUID: 'order-d',
  },
])

const lyftRidesHeader =
  'status,requested_timestamp,requested_lat,requested_lng,pickup_timestamp,pickup_address,pickup_lat,pickup_lng,destination_address,dropoff_timestamp,dropoff_lat,dropoff_lng'

export const lyftRides = (rows: Record<string, string>[]) => csvOf(lyftRidesHeader, rows)

export const lyftRide = (pickup: string, dropoff: string, pickup_address: string) => ({
  status: 'finished',
  requested_timestamp: pickup,
  requested_lat: '30.1234',
  requested_lng: '-140.12345',
  pickup_timestamp: pickup,
  pickup_address,
  pickup_lat: '30.12345',
  pickup_lng: '-140.123456',
  destination_address: '1 Pier Rd, Riverton, CA 94000, US',
  dropoff_timestamp: dropoff,
  dropoff_lat: '30.54321',
  dropoff_lng: '-140.54321',
})

const lyftUnfinished = (status: string, requested_timestamp: string) => ({
  status,
  requested_timestamp,
  requested_lat: '30.12345',
  requested_lng: '-140.12345',
  pickup_timestamp: '',
  pickup_address: '410 Harbor Way, Riverton, CA 94000, United States',
  pickup_lat: '',
  pickup_lng: '',
  destination_address: '12 Mill Rd, Fairview, CA, United States',
  dropoff_timestamp: '',
  dropoff_lat: '',
  dropoff_lng: '',
})

export const lyftRidesCsv = lyftRides([
  lyftRide(
    '2026-03-14 16:00:00 UTC',
    '2026-03-14 16:24:00 UTC',
    '410 Harbor Way, Riverton, CA 94000, United States',
  ),
  lyftRide(
    '2026-03-14 18:10:00 UTC',
    '2026-03-14 18:40:00 UTC',
    '77 Orchard Ln, Riverton, CA 94000-1234, USA',
  ),
  lyftRide(
    '2026-06-02 09:30:00 UTC',
    '2026-06-02 10:15:00 UTC',
    '12 Mill Rd, Fairview, CA 94100, US',
  ),
  lyftRide(
    '2026-07-20 14:00:00 UTC',
    '2026-07-20 14:12:00 UTC',
    'Riverton Airport Garage 2, Zone C2',
  ),
  lyftRide(
    '2026-01-01 05:30:00 UTC',
    '2026-01-01 05:50:00 UTC',
    '9 Elm St, Lakemont, CA, Stany Zjednoczone',
  ),
  lyftUnfinished('canceled', '2026-04-01 12:00:00 UTC'),
  lyftUnfinished('lapsed', '2026-04-02 12:00:00 UTC'),
  lyftRide(
    '2025-11-05 17:00:00 UTC',
    '2025-11-05 18:30:00 UTC',
    '5 Bay St, Fairview, CA 94100, US',
  ),
])

export const lyftUnfinishedCsv = lyftRides([
  lyftUnfinished('canceled', '2026-04-01 12:00:00 UTC'),
  lyftUnfinished('lapsed', '2026-04-02 12:00:00 UTC'),
  {
    ...lyftRide(
      '2026-04-03 12:00:00 UTC',
      '2026-04-03 12:10:00 UTC',
      '1 Pier Rd, Riverton, CA 94000, US',
    ),
    status: 'canceled',
  },
  {
    ...lyftRide(
      '2026-04-04 12:00:00 UTC',
      '2026-04-04 12:10:00 UTC',
      '1 Pier Rd, Riverton, CA 94000, US',
    ),
    status: 'lapsed',
  },
])

const lyftPaymentsHeader = 'created_at,amount,currency,payment_method,last_four,email_address'

export const lyftPayments = (rows: Record<string, string>[]) => csvOf(lyftPaymentsHeader, rows)

export const lyftCharge = (created_at: string, amount: string, payment_method = 'card') => ({
  created_at,
  amount,
  currency: 'USD',
  payment_method,
  last_four: payment_method === 'card' ? '*0000' : '',
  email_address: '',
})

export const lyftPaymentsCsv = lyftPayments([
  lyftCharge('2026-03-14 16:30:00 UTC', '18.40'),
  lyftCharge('2026-03-14 18:45:00 UTC', '21.15'),
  lyftCharge('2026-06-02 10:20:00 UTC', '5', 'coupon'),
  lyftCharge('2026-06-02 10:21:00 UTC', '31.7'),
  lyftCharge('2026-01-01 06:00:00 UTC', '12'),
  lyftCharge('2025-11-05 18:35:00 UTC', '64.00'),
])

export function headline(slides: Slide[], title: string) {
  const slide = slides.find((s) => s.title === title)
  if (slide?.kind === 'stat') return formatStat(slide)
  if (slide?.kind === 'ranking') return topLabel(slide)
  return undefined
}

export const gitlabUser = [
  { id: 64248, username: 'stanhu', state: 'active', web_url: 'https://gitlab.com/stanhu' },
]

export const gitlabPush = (created_at: string, project_id = 278964, commit_count = 2) => ({
  id: 6490326972,
  project_id,
  action_name: 'pushed to',
  target_id: project_id,
  target_type: 'Project',
  author_id: 64248,
  created_at,
  push_data: {
    commit_count,
    action: 'pushed',
    ref_type: 'branch',
    ref: 'main',
    commit_title: "Merge branch 'renovate/langsmith-0.x-lockfile' into 'main'",
  },
  author_username: 'stanhu',
})

export const gitlabBranchDeleted = (created_at: string, project_id = 2009901) => ({
  ...gitlabPush(created_at, project_id, 0),
  action_name: 'deleted',
  push_data: { commit_count: 0, action: 'removed', ref_type: 'branch', ref: 'mvcc-pushed' },
})

export const gitlabOpened = (
  target_type: 'MergeRequest' | 'Issue',
  created_at: string,
  project_id = 2009901,
) => ({
  id: 6488205277,
  project_id,
  action_name: 'opened',
  target_id: 579341474,
  target_iid: 9673,
  target_type,
  author_id: 64248,
  target_title: 'mvcc: Let Rails access checks read pushed objects',
  created_at,
  author_username: 'stanhu',
})

export const gitlabProjects = [
  { id: 278964, name: 'GitLab', path_with_namespace: 'gitlab-org/gitlab' },
  { id: 2009901, name: 'Gitaly', path_with_namespace: 'gitlab-org/gitaly' },
  { id: 13284652, name: 'git', path_with_namespace: 'gitlab-org/git' },
]

export const hnPage = (hits: unknown[], nbHits = hits.length) => ({
  exhaustive: { nbHits: true, typo: true },
  exhaustiveNbHits: true,
  exhaustiveTypo: true,
  hits,
  hitsPerPage: 1000,
  nbHits,
  nbPages: Math.ceil(nbHits / 1000),
  page: 0,
  query: '',
})

export const hnStory = (
  created_at_i: number,
  points: number | null = 120,
  title = 'Confusion Attacks: Exploiting Hidden Semantic Ambiguity in Apache HTTP Server',
) => ({ created_at_i, objectID: `${created_at_i}`, points, title })

export const hnComment = (created_at_i: number, objectID = `${created_at_i}`) => ({
  created_at_i,
  objectID,
})

export const bskyDid = 'did:plc:z72i7hdynmk6r22z27h6tvur'

const bskyAuthor = (labels: unknown[] = []) => ({
  did: bskyDid,
  handle: 'bsky.app',
  displayName: 'Bluesky',
  labels,
})

export const bskyOptOut = {
  src: bskyDid,
  uri: `at://${bskyDid}/app.bsky.actor.profile/self`,
  cid: 'bafyreiaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  val: '!no-unauthenticated',
  cts: '1970-01-01T00:00:00.000Z',
}

const bskyReplyRef = {
  parent: {
    cid: 'bafyreicukrrriqobyd7rnkyheos3afuubvwrqddmhvjjkxu4bpt6bz2jnq',
    uri: `at://${bskyDid}/app.bsky.feed.post/3n2opitysuc2j`,
  },
  root: {
    cid: 'bafyreihjpuz225u5djer7b6oqj5aszoqcblsjogyzlkr2ipw65cz3sk45m',
    uri: `at://${bskyDid}/app.bsky.feed.post/3n2opitxdyc2j`,
  },
}

const bskyTag = (tag: string) => ({
  features: [{ $type: 'app.bsky.richtext.facet#tag', tag }],
  index: { byteEnd: 317, byteStart: 309 },
})

const bskyMention = {
  $type: 'app.bsky.richtext.facet',
  features: [{ $type: 'app.bsky.richtext.facet#mention', did: 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb' }],
  index: { byteEnd: 31, byteStart: 15 },
}

export const bskyPost = (
  createdAt: string,
  {
    text = "That's just science 👇",
    likeCount = 7997,
    repostCount = 515,
    reply = false,
    tags = [] as string[],
    labels = [] as unknown[],
  } = {},
) => ({
  post: {
    uri: `at://${bskyDid}/app.bsky.feed.post/3n3fbpqxoj227`,
    author: bskyAuthor(labels),
    record: {
      $type: 'app.bsky.feed.post',
      createdAt,
      text,
      ...(reply && { reply: bskyReplyRef }),
      facets: [bskyMention, ...tags.map(bskyTag)],
      langs: ['en'],
    },
    replyCount: 82,
    repostCount,
    likeCount,
    indexedAt: '2026-11-28T17:58:10.343Z',
    labels: [],
  },
})

export const bskyStrayPost = (createdAt: string) => ({
  post: {
    uri: 'at://did:plc:aaaaaaaaaaaaaaaaaaaaaaaa/app.bsky.feed.post/3aaaaaaaaaaaa',
    author: {
      did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa',
      handle: 'someone.example.com',
      displayName: 'Someone',
      labels: [{ ...bskyOptOut, src: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa' }],
    },
    record: {
      $type: 'app.bsky.feed.post',
      createdAt,
      text: 'a post by another account',
      facets: [bskyTag('SciComm')],
      langs: ['en'],
    },
    replyCount: 3,
    repostCount: 7,
    likeCount: 42,
    indexedAt: '2026-12-01T18:00:00.000Z',
    labels: [],
  },
})

export const bskyRepost = (createdAt: string) => ({
  ...bskyStrayPost(createdAt),
  reason: {
    $type: 'app.bsky.feed.defs#reasonRepost',
    by: bskyAuthor(),
    indexedAt: '2026-12-01T18:58:53.653Z',
  },
})

export const bskyPage = (feed: unknown[], cursor?: string) => ({
  feed,
  ...(cursor !== undefined && { cursor }),
})

export const bskyNotFound = { error: 'InvalidRequest', message: 'Profile not found' }
