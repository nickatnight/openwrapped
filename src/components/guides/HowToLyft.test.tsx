// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { lyft } from '@/lib/vendors'
import { year } from '@/lib/year'

import { HowToLyft } from './HowToLyft'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Lyft guide has one title and its sections in order', () => {
  render(<HowToLyft />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Request your data',
    'What to drop',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test('the request steps are one ordered list through the app, then the identity check and the email', () => {
  render(<HowToLyft />)
  const request = section('Request your data')
  const [list, ...more] = within(request).getAllByRole('list')
  expect(more).toEqual([])
  expect(list?.tagName).toBe('OL')
  expect(list?.textContent).toMatch(
    /Account.*Settings.*Safety.*Privacy.*Data management.*Request your data.*confirm/i,
  )
  expect(request.textContent).toMatch(/emails you a download link.*within a few hours/i)
})

test('every file the guide says to drop is one the Lyft source picks up', () => {
  render(<HowToLyft />)
  const names = within(section('What to drop'))
    .getAllByRole('code')
    .map((c) => c.textContent ?? '')
  expect(names).toEqual(['passenger_rides.csv', 'payments_from_user.csv'])
  for (const name of names) expect(name).toMatch(lyft.filePattern)
})

test('the guide says what is skipped, how money, cities and time are read, and that nothing is uploaded', () => {
  render(<HowToLyft />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/canceled/)
  expect(reads).toMatch(/leaves out anything paid with a coupon/)
  expect(reads).toMatch(/bike, scooter and tip charges/)
  expect(reads).toMatch(/state, ZIP code and country/)
  expect(reads).toMatch(/no distance/)
  expect(reads).toMatch(/UTC.*time zone/)
  expect(reads).toContain(`Only rides picked up in ${year} count`)
  expect(reads).toMatch(/nothing is uploaded/i)
})

test('troubleshooting covers each bad file, an unsupported file and an empty year', () => {
  render(<HowToLyft />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    `"passenger_rides.csv isn't Lyft's list of rides."`,
    `"Didn't find a supported export in that file."`,
    `"No activity found for ${year}."`,
  ])
  expect(section('If it goes wrong').textContent).toMatch(/only the payments file/)
})

test('the troubleshooting headings quote the messages the parser throws', async () => {
  await expect(lyft.wrap({ 'passenger_rides.csv': 'a,b\n1,2\n' }, year)).rejects.toThrow(
    "passenger_rides.csv isn't Lyft's list of rides.",
  )
})

test("the guide links to the privacy page and Lyft's privacy policy, then the Make your wrap button", () => {
  render(<HowToLyft />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    ["Lyft's privacy policy", 'https://www.lyft.com/privacy'],
    ['Make your wrap', base],
  ])
})

test('the Lyft guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToLyft />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
