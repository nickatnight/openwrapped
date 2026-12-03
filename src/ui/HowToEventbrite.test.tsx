// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { year } from '../domain'
import { eventbrite } from '../vendors/eventbrite'
import { HowToEventbrite } from './HowToEventbrite'
import { Layout } from './Layout'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const privacyCenter = 'https://privacy.eventbrite.com/policies'
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Eventbrite guide has one title and its sections in order', () => {
  render(<HowToEventbrite />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Request your data',
    'What to drop',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test("the request steps are an ordered list that starts at Eventbrite's privacy page", () => {
  render(<HowToEventbrite />)
  const request = section('Request your data')
  const [list, ...more] = within(request).getAllByRole('list')
  expect(more).toEqual([])
  expect(list?.tagName).toBe('OL')
  expect(list?.textContent).toMatch(/Take control of your data.*Download data.*Confirm/)
  expect(within(request).getByRole('link').getAttribute('href')).toBe(privacyCenter)
  expect(request.textContent).toMatch(/emails you/)
})

test('the guide says to drop the ZIP or Orders.json, and names only files the parser picks up', () => {
  render(<HowToEventbrite />)
  const drop = section('What to drop')
  expect(drop.textContent).toMatch(/ZIP/)
  const names = within(drop)
    .getAllByRole('code')
    .map((c) => c.textContent ?? '')
  expect(names).toEqual(['Orders.json'])
  for (const name of names) expect(name).toMatch(eventbrite.filePattern)
})

test('the guide says how events, money and time are read, and that nothing is uploaded', () => {
  render(<HowToEventbrite />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/count as one event/)
  expect(reads).toMatch(/fees included/)
  expect(reads).toMatch(/US dollars/)
  expect(reads).toMatch(/start in 2026/)
  expect(reads).toMatch(/nothing is uploaded/i)
})

test('troubleshooting covers an unreadable file, an unsupported file and an empty year', () => {
  render(<HowToEventbrite />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    `"Orders.json isn't an Eventbrite order list."`,
    `"Didn't find a supported export in that file."`,
    '"No activity found for 2026."',
  ])
})

test('the message the guide quotes for an unreadable file is the one the parser throws', () => {
  render(<HowToEventbrite />)
  const [quoted] = within(section('If it goes wrong')).getAllByRole('heading', { level: 3 })
  expect(() => eventbrite.wrap({ 'Orders.json': '{}' }, year)).toThrow(
    quoted?.textContent?.slice(1, -1),
  )
})

test("the guide links to the privacy page and Eventbrite's privacy page, then the Make your wrap button", () => {
  render(<HowToEventbrite />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    ["Eventbrite's privacy page", privacyCenter],
    ['Make your wrap', base],
  ])
})

// The table shows each order's event_data fields beside gross, as Orders.json nests them.
const ordersFrom = (keep: (field: string) => boolean) => {
  const table = screen.getByRole('table')
  const head = [...table.querySelectorAll('thead th:not(.more)')].map((th) => th.textContent ?? '')
  const lit = [...table.querySelectorAll('thead th:not(.more)')].map((th) =>
    th.classList.contains('read'),
  )
  const rows = [...table.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td:not(.more)')].map((td) => td.textContent ?? ''),
  )
  const orders = rows.map((row) => {
    const fields = Object.fromEntries(
      head.flatMap((field, i) => (keep(field) || lit[i] ? [[field, row[i]]] : [])),
    )
    const { gross, ...event_data } = fields
    return gross === undefined ? { event_data } : { event_data, gross }
  })
  return JSON.stringify(orders)
}

test('the Eventbrite guide shows orders the wrap reads into the cards it shows', () => {
  render(<HowToEventbrite />)
  const made = eventbrite.wrap({ 'Orders.json': ordersFrom(() => true) }, year).slides
  const picker = screen.getByRole('group', { name: 'Pick a card to light the columns it reads' })
  const shown = within(picker)
    .getAllByRole('img')
    .map((i) => i.getAttribute('alt')?.split(',')[0])
  expect(made.map((s) => s.title)).toEqual(expect.arrayContaining(shown))
})

test('the Eventbrite guide lights every field its wrap reads: the lit fields alone make the same wrap', () => {
  render(<HowToEventbrite />)
  expect(eventbrite.wrap({ 'Orders.json': ordersFrom(() => false) }, year)).toEqual(
    eventbrite.wrap({ 'Orders.json': ordersFrom(() => true) }, year),
  )
})

test('the Eventbrite guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToEventbrite />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
