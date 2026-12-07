import type { Vendor } from '@/types/domain'

import { loaded } from './handles'

const readerFailed = "The file reader couldn't load. Reload the page to try again."

// Each parser loads behind its own literal import() on the first drop that needs it, so the page ships none.
export const netflix: Vendor = {
  name: 'Netflix',
  filePattern: /ViewingActivity\.csv$/,
  guide: 'how-to/netflix/',
  delivery: 'Arrives in up to 30 days',
  wrap: async (files, year) => (await loaded(import('./netflix'), readerFailed)).wrap(files, year),
}

export const uber: Vendor = {
  name: 'Uber',
  filePattern: /(rider_lifetime_trips|eats_order_details)[^/]*\.csv$/,
  guide: 'how-to/uber/',
  delivery: "Download it from Uber's Privacy Center",
  wrap: async (files, year) => (await loaded(import('./uber'), readerFailed)).wrap(files, year),
}

export const doordash: Vendor = {
  name: 'DoorDash',
  // Only the order file is read; the export's profile, payment and demographic files never leave the ZIP.
  filePattern: /consumer_order_details\.csv$/,
  guide: 'how-to/doordash/',
  delivery: "Emailed when it's ready",
  wrap: async (files, year) => (await loaded(import('./doordash'), readerFailed)).wrap(files, year),
}

export const eventbrite: Vendor = {
  name: 'Eventbrite',
  filePattern: /(^|\/)Orders\.json$/,
  guide: 'how-to/eventbrite/',
  delivery: "Emailed as a ZIP when it's ready",
  wrap: async (files, year) =>
    (await loaded(import('./eventbrite'), readerFailed)).wrap(files, year),
}

export const vendors = [netflix, uber, doordash, eventbrite]
