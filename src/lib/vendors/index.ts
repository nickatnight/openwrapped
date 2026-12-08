import type { Vendor } from '@/types/domain'

import { loaded } from './handles'

export const readerFailed = "The file reader couldn't load. Reload the page to try again."

const lazyParser =
  (name: keyof typeof import('./parsers')): Vendor['wrap'] =>
  async (files, year) =>
    (await loaded(import('./parsers'), readerFailed))[name](files, year)

export const netflix: Vendor = {
  name: 'Netflix',
  filePattern: /ViewingActivity\.csv$/,
  guide: 'how-to/netflix/',
  delivery: 'Arrives in up to 30 days',
  wrap: lazyParser('netflix'),
}

export const uber: Vendor = {
  name: 'Uber',
  filePattern: /(rider_lifetime_trips|eats_order_details)[^/]*\.csv$/,
  guide: 'how-to/uber/',
  delivery: "Download it from Uber's Privacy Center",
  wrap: lazyParser('uber'),
}

export const doordash: Vendor = {
  name: 'DoorDash',
  filePattern: /consumer_order_details\.csv$/,
  guide: 'how-to/doordash/',
  delivery: "Emailed when it's ready",
  wrap: lazyParser('doordash'),
}

export const eventbrite: Vendor = {
  name: 'Eventbrite',
  filePattern: /(^|\/)Orders\.json$/,
  guide: 'how-to/eventbrite/',
  delivery: "Emailed as a ZIP when it's ready",
  wrap: lazyParser('eventbrite'),
}

export const lyft: Vendor = {
  name: 'Lyft',
  filePattern: /(^|\/)(passenger_rides|payments_from_user)\.csv$/,
  guide: 'how-to/lyft/',
  delivery: 'Emailed within a few hours',
  wrap: lazyParser('lyft'),
}

export const vendors = [netflix, uber, doordash, eventbrite, lyft]
