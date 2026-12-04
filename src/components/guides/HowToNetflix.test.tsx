// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { netflix } from '@/lib/vendors/netflix'

import { HowToNetflix } from './HowToNetflix'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Netflix guide has one title and its sections in order', () => {
  render(<HowToNetflix />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'Request your data',
    'What to drop',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test("the request steps are an ordered list, with Netflix's own time estimate", () => {
  render(<HowToNetflix />)
  const request = section('Request your data')
  const list = within(request).getByRole('list')
  expect(list.tagName).toBe('OL')
  expect(list.textContent).toContain('netflix.com/account/getmyinfo')
  expect(request.textContent).toMatch(/up to 30 days/)
})

test('the guide says to drop the ZIP or just the viewing activity file', () => {
  render(<HowToNetflix />)
  const drop = section('What to drop').textContent
  expect(drop).toMatch(/ZIP/)
  expect(drop).toContain('CONTENT_INTERACTION/ViewingActivity.csv')
})

test('every file the guide says to drop is one the Netflix parser picks up', () => {
  render(<HowToNetflix />)
  const names = within(section('What to drop'))
    .getAllByRole('code')
    .map((c) => c.textContent ?? '')
  expect(names).not.toEqual([])
  for (const name of names) expect(name).toMatch(netflix.filePattern)
})

test('the guide says what is skipped, how profiles count, how time is read, and that nothing is uploaded', () => {
  render(<HowToNetflix />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/trailers and previews/)
  expect(reads).toMatch(/every profile/i)
  expect(reads).not.toMatch(/doesn't split/i)
  expect(reads).toMatch(/two or more profiles/i)
  expect(reads).toMatch(/pick one profile/i)
  expect(reads).toMatch(/UTC/)
  expect(reads).toMatch(/2026/)
  expect(reads).toMatch(/nothing is uploaded/i)
  expect(reads).toMatch(/three or more sessions in one day.*three or more days in a row/)
})

test('troubleshooting covers an unsupported file, an empty year and cut titles', () => {
  render(<HowToNetflix />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    `"Didn't find a supported export in that file."`,
    '"No activity found for 2026."',
    'A title is cut short in Top shows',
  ])
})

test("the guide links to the privacy page and Netflix's own instructions, then the Make your wrap button", () => {
  render(<HowToNetflix />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    ["Netflix's own instructions", 'https://help.netflix.com/en/node/100624'],
    ['Make your wrap', base],
  ])
})

test('the Netflix guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToNetflix />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
