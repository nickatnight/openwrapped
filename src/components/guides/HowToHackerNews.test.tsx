// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { cspFor } from '@/lib/csp'
import { handleSources } from '@/lib/vendors/handles'

import { HowToHackerNews } from './HowToHackerNews'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Hacker News guide has one title and its sections in order', () => {
  render(<HowToHackerNews />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'What to type',
    'What a lookup sends',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test('the steps are an ordered list that names the source as the picker does and says case matters', () => {
  render(<HowToHackerNews />)
  const steps = within(section('What to type')).getByRole('list')
  expect(steps.tagName).toBe('OL')
  expect(handleSources.map((s) => s.name)).toContain('Hacker News')
  // Point at the form by its own label, which reads true at every width.
  expect(steps.textContent).toContain('pick Hacker News under "Or try it with your handle"')
  expect(section('What to type').textContent).toMatch(/case-sensitive/)
  expect(section('What to type').textContent).toMatch(/no export/i)
})

test('the guide names the one address a lookup asks, what it sends, and who runs it', () => {
  render(<HowToHackerNews />)
  const sends = section('What a lookup sends')
  const connect = cspFor(undefined).find((d) => d.startsWith('connect-src ')) ?? ''
  const address = within(sends).getByText(/^hn\.algolia\.com\//)
  expect(address.tagName).toBe('CODE')
  expect(connect.split(' ')).toContain(`https://${address.textContent}`)
  expect(sends.textContent).toMatch(/only your username and the start and end of 2026/)
  expect(sends.textContent).toMatch(/Algolia/)
  expect(sends.textContent).toMatch(/IP address/)
  expect(
    within(sends)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([["Algolia's privacy policy", 'https://www.algolia.com/policies/privacy']])
})

test('the guide says what is read, that comment text is not, and why counts can differ from HN', () => {
  render(<HowToHackerNews />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/never the text/)
  expect(reads).toMatch(/2026/)
  expect(reads).toMatch(/dead and deleted/)
  expect(reads).toMatch(/latest 5,000/)
  expect(reads).toMatch(/three or more times in one day.*three or more days in a row/)
})

test('troubleshooting covers an unknown user, an empty year and the lookup limit', () => {
  render(<HowToHackerNews />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    '"No Hacker News user named …"',
    '"No Hacker News stories or comments by … in 2026."',
    `"Hacker News Search limits lookups, and the limit is used up."`,
  ])
})

test('the guide links to the privacy page and ends on the Make your wrap button', () => {
  render(<HowToHackerNews />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    ['Make your wrap', base],
  ])
})

test('the Hacker News guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToHackerNews />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
