// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { cspFor } from '@/lib/csp'
import { handleSources } from '@/lib/vendors/handles'

import { HowToBluesky } from './HowToBluesky'

afterEach(cleanup)

const base = import.meta.env.BASE_URL
const section = (heading: string) =>
  screen.getByRole('heading', { level: 2, name: heading }).nextElementSibling as HTMLElement

test('the Bluesky guide has one title and its sections in order', () => {
  render(<HowToBluesky />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'What to type',
    'What a lookup sends',
    'What the wrap reads',
    'If it goes wrong',
    'Make your wrap',
  ])
})

test('the steps are an ordered list that names the source as the picker does and says where the handle is', () => {
  render(<HowToBluesky />)
  const steps = within(section('What to type')).getByRole('list')
  expect(steps.tagName).toBe('OL')
  expect(handleSources.map((s) => s.name)).toContain('Bluesky')
  // Point at the form by its own label, which reads true at every width.
  expect(steps.textContent).toContain('pick Bluesky under "Or try it with your handle"')
  expect(section('What to type').textContent).toMatch(/name\.bsky\.social/)
  expect(section('What to type').textContent).toMatch(/your profile/)
  expect(section('What to type').textContent).toMatch(/no export/i)
})

test('the guide names the one address a lookup asks, what it sends, and who runs it', () => {
  render(<HowToBluesky />)
  const sends = section('What a lookup sends')
  const connect = cspFor(undefined).find((d) => d.startsWith('connect-src ')) ?? ''
  const address = within(sends).getByText(/^public\.api\.bsky\.app\//)
  expect(address.tagName).toBe('CODE')
  expect(connect.split(' ')).toContain(`https://${address.textContent}`)
  expect(sends.textContent).toContain(
    'app.bsky.feed.getAuthorFeed and carries only your handle, the kind of feed and how many posts to send at once. From the second request on, it also carries the marker Bluesky sent back with the previous batch of posts, which says where that batch ended. Your browser sends no cookies.',
  )
  expect(sends.textContent).toMatch(/Bluesky Social PBC/)
  expect(sends.textContent).toMatch(/IP address/)
  expect(sends.textContent).toMatch(/stops after 20 requests/)
  expect(
    within(sends)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([["Bluesky's privacy policy", 'https://bsky.social/about/support/privacy-policy']])
})

test('the guide says what is read: public posts and replies, no reposts, likes as of today, and the opt-out', () => {
  render(<HowToBluesky />)
  const reads = section('What the wrap reads').textContent
  expect(reads).toMatch(/public posts and replies/)
  expect(reads).toMatch(/leaves out your reposts of other people's posts/)
  expect(reads).toMatch(/as of today/)
  expect(reads).toMatch(/2026/)
  expect(reads).toMatch(/people who aren't signed in/)
  expect(reads).toMatch(/at least/)
  expect(reads).toMatch(/three or more times in one day.*three or more days in a row/)
})

test('troubleshooting covers an unknown handle, an unconfirmed handle, an empty year, a read that stops short of the year, the opt-out and the lookup limit', () => {
  render(<HowToBluesky />)
  expect(
    within(section('If it goes wrong'))
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    '"No Bluesky account named …"',
    `"Bluesky didn't confirm that … is this account's handle"`,
    '"No Bluesky posts or replies by … in 2026."',
    `"… don't reach back to 2026."`,
    '"… asked Bluesky to hide their posts"',
    `"Bluesky limits lookups, and the limit is used up."`,
  ])
})

test('the guide links to the privacy page and ends on the Make your wrap button', () => {
  render(<HowToBluesky />)
  const links = within(section('Make your wrap')).getAllByRole('link')
  expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
    ['privacy page', `${base}privacy/`],
    ['Make your wrap', base],
  ])
})

test('the Bluesky guide has no axe violations inside the site layout', async () => {
  render(
    <Layout page="how-to">
      <HowToBluesky />
    </Layout>,
  )
  // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
  const { violations } = await axe.run(document.body, { preload: { assets: ['cssom'] } })
  expect(violations.map((v) => v.id)).toEqual([])
})
