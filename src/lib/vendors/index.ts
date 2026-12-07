import type { Parse, Vendor } from '@/types/domain'

import { loaded } from './handles'

export const readerFailed = "The file reader couldn't load. Reload the page to try again."

const lazyParser =
  (parser: () => Promise<{ wrap: Parse }>): Vendor['wrap'] =>
  async (files, year) =>
    (await loaded(parser(), readerFailed)).wrap(files, year)

export const netflix: Vendor = {
  name: 'Netflix',
  filePattern: /ViewingActivity\.csv$/,
  guide: 'how-to/netflix/',
  delivery: 'Arrives in up to 30 days',
  wrap: lazyParser(() => import('./netflix')),
}

export const uber: Vendor = {
  name: 'Uber',
  filePattern: /(rider_lifetime_trips|eats_order_details)[^/]*\.csv$/,
  guide: 'how-to/uber/',
  delivery: "Download it from Uber's Privacy Center",
  wrap: lazyParser(() => import('./uber')),
}

export const doordash: Vendor = {
  name: 'DoorDash',
  filePattern: /consumer_order_details\.csv$/,
  guide: 'how-to/doordash/',
  delivery: "Emailed when it's ready",
  wrap: lazyParser(() => import('./doordash')),
}

export const eventbrite: Vendor = {
  name: 'Eventbrite',
  filePattern: /(^|\/)Orders\.json$/,
  guide: 'how-to/eventbrite/',
  delivery: "Emailed as a ZIP when it's ready",
  wrap: lazyParser(() => import('./eventbrite')),
}

export const vendors = [netflix, uber, doordash, eventbrite]
