// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { doordash } from '@/lib/vendors/doordash'

import { HowToDoorDash } from './HowToDoorDash'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the DoorDash guide has one title and its sections in order', () => {
  render(<HowToDoorDash />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Request your data',
    'What to drop',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test('the request steps are ordered lists, for the web and for the app', () => {
  render(<HowToDoorDash />)
  const request = section('Request your data')
  const lists = within(request).getAllByRole('list')
  expect(lists.map((l) => l.tagName)).toEqual(['OL', 'OL'])
  for (const list of lists) expect(list.textContent).toMatch(/Request Archive/)
  expect(request.textContent).toMatch(/emails? you/)
})

test("on the web, the guide links the Manage Account page DoorDash's privacy policy gives", () => {
  render(<HowToDoorDash />)
  expect(
    within(section('Request your data'))
      .getByRole('link', { name: 'Manage Account page' })
      .getAttribute('href'),
  ).toBe('https://www.doordash.com/consumer/privacy/manage_account')
})

test('the guide names the one file to drop', () => {
  render(<HowToDoorDash />)
  expect(section('What to drop').textContent).toContain('consumer_order_details.csv')
})

test('every file the guide says to drop is one the DoorDash parser picks up', () => {
  render(<HowToDoorDash />)
  const names = within(section('What to drop'))
    .getAllByRole('code')
    .map((c) => c.textContent ?? '')
  expect(names).not.toEqual([])
  for (const name of names) expect(name).toMatch(doordash.filePattern)
})

test('the guide says how money and time are read, and that nothing is uploaded', () => {
  render(<HowToDoorDash />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/before fees, tax and tip/)
  expect(reads).toMatch(/US dollars/)
  expect(reads).toMatch(/UTC/)
  expect(reads).toMatch(/2026/)
  expect(reads).toMatch(/nothing is uploaded/i)
  expect(reads).toMatch(/three or more orders in one day.*three or more days in a row/)
})

test('troubleshooting covers the ZIP, an unsupported file and an empty year', () => {
  render(<HowToDoorDash />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    'Dropped the ZIP instead of the CSV',
    `"Didn't find a supported export in that file."`,
    '"No activity found for 2026."',
  ])
})

test("the guide links to the privacy page and DoorDash's own instructions, then the Make your wrap button", () => {
  render(<HowToDoorDash />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    [
      "DoorDash's help article",
      'https://help.doordash.com/en-us/consumers/article/i-want-to-delete-my-personal-information-data-from-doordash',
    ],
    ["DoorDash's privacy policy", 'https://about.doordash.com/en-us/privacy'],
    ['Make your wrap', base],
  ])
  expect(section('Make your wrap').textContent).toMatch(
    /help article for the web steps, or "How do I access my data\?" in DoorDash's privacy policy for the app steps/,
  )
})

test('the DoorDash guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToDoorDash />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
