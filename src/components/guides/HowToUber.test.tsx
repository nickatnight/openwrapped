// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { uber } from '@/lib/vendors/uber'
import { year } from '@/lib/year'

import { HowToUber } from './HowToUber'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Uber guide has one title and its sections in order', () => {
  render(<HowToUber />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Request your data',
    'What to drop',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test('the request steps are ordered lists, in the app and on the web', () => {
  render(<HowToUber />)
  const lists = within(section('Request your data')).getAllByRole('list')
  expect(lists.map((l) => l.tagName)).toEqual(['OL', 'OL'])
  expect(lists[0]?.textContent).toMatch(/Account.*Settings.*Privacy/)
  expect(lists[1]?.textContent).toContain('myprivacy.uber.com')
})

test('the guide says to drop the ZIP, or the rides file, the Eats file, or both', () => {
  render(<HowToUber />)
  const drop = section('What to drop').textContent
  expect(drop).toMatch(/ZIP/)
  expect(drop).toMatch(/either or both/)
  expect(drop).toMatch(/from inside the ZIP/)
  expect(
    within(section('What to drop'))
      .getAllByRole('code')
      .map((c) => c.textContent),
  ).toEqual(['rider_lifetime_trips-0.csv', 'eats_order_details-0.csv'])
})

test('the guide names no folder inside the ZIP, since Uber does not document one', () => {
  render(<HowToUber />)
  expect(document.body.textContent).not.toMatch(/Rider\/|Eats\/|Eater\//)
})

test('every file the guide says to drop is one the Uber parser picks up', () => {
  render(<HowToUber />)
  const names = within(section('What to drop'))
    .getAllByRole('code')
    .map((c) => c.textContent ?? '')
  expect(names).not.toEqual([])
  for (const name of names) expect(name).toMatch(uber.filePattern)
})

test('the guide says what is skipped, how money and time are read, and that nothing is uploaded', () => {
  render(<HowToUber />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/not completed/)
  expect(reads).toContain(`currency of the first completed ${year} ride listed in the file`)
  expect(reads).toContain(`currency of the first completed ${year} order listed in the file`)
  expect(reads).toMatch(/local time/)
  expect(reads).toMatch(/three or more rides in one day.*three or more orders in one day/)
  expect(reads).toMatch(/2026/)
  expect(reads).toMatch(/nothing is uploaded/i)
})

test('troubleshooting covers an unsupported file, an empty year and the currency', () => {
  render(<HowToUber />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    `"Didn't find a supported export in that file."`,
    '"No activity found for 2026."',
    'A total is in the wrong currency',
  ])
  expect(section('If it goes wrong').textContent).toContain(
    `currency of the first completed ${year} ride, or Eats order, listed in the file`,
  )
})

test("the guide links to the privacy page and Uber's own instructions, then the Make your wrap button", () => {
  render(<HowToUber />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    [
      "Uber's own instructions",
      'https://help.uber.com/riders/article/whats-in-your-data-download?nodeId=3d476006-87a4-4404-ac1e-216825414e05',
    ],
    ['Make your wrap', base],
  ])
})

test('the Uber guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToUber />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
