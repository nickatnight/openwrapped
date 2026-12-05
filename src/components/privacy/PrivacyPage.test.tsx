// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, assert, expect, test, vi } from 'vitest'

import { answer, leaves } from '@/components/ui/leaves'
import { Layout } from '@/layouts/Layout'
import { cspFor } from '@/lib/csp'
import { optOutIds, wireOptOut } from '@/scripts/optOut'

import { PrivacyPage } from './PrivacyPage'

const staticPage = () =>
  render(
    <Layout page="privacy">
      <PrivacyPage />
    </Layout>,
  )
const page = () => {
  staticPage()
  wireOptOut(document)
}
const toggle = () => screen.getByRole<HTMLInputElement>('checkbox', { name: /count my visits/i })
const status = () => screen.getByRole('status').textContent
const signal = () =>
  screen.getByText(/do not track or global privacy control\), so your visits are never counted/i)
const OPTED_OUT = "You're opted out. This browser won't be counted."
const COUNTED = 'This browser is counted, with no cookies. Untick the box to stop.'
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
const setDoNotTrack = (value: string | null) =>
  Object.defineProperty(navigator, 'doNotTrack', { value, configurable: true })
const setGlobalPrivacyControl = (value: boolean | undefined) =>
  Object.defineProperty(navigator, 'globalPrivacyControl', { value, configurable: true })
const violations = async () =>
  (await axe.run(document.body)).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  localStorage.clear()
  setDoNotTrack(null)
  setGlobalPrivacyControl(undefined)
})

test('the privacy page names its date and how to reach a person', () => {
  page()
  expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
    'Privacy',
  ])
  expect(screen.getByText(/last updated/i).textContent).toMatch(/2 December 2026/)
  for (const a of screen.getAllByRole('link', { name: 'support@openwrapped.com' }))
    expect(a.getAttribute('href')).toBe('mailto:support@openwrapped.com')
})

test('the last-updated line ends the page, after Contact, not above a heading', () => {
  page()
  const updated = screen.getByText(/last updated/i)
  expect(updated.closest('main')?.lastElementChild).toBe(updated)
  const contact = screen.getByRole('heading', { level: 2, name: 'Contact' })
  expect(contact.compareDocumentPosition(updated) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('with page counting on, the page explains Umami and offers an opt-out', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  page()
  expect(headings()).toEqual([
    'What leaves this tab',
    'Who runs OpenWrapped',
    'Your files',
    'GitHub lookups',
    'GitLab lookups',
    'Hacker News lookups',
    'Bluesky lookups',
    'Analytics',
    'Storage on your device',
    'Your choices',
    'Contact',
  ])
  expect(screen.getByRole('link', { name: /umami's privacy policy/i }).getAttribute('href')).toBe(
    'https://umami.is/privacy',
  )
  expect(
    screen.getByText(/your country, region and city, worked out from your IP address/),
  ).toBeTruthy()
  expect(
    screen.getByText(/page views from one browser count as one visitor for about a month/),
  ).toBeTruthy()
  expect(toggle().checked).toBe(true)
  expect(signal().hidden).toBe(true)
  expect(
    screen.getByText(/^Nothing, unless you opt out\. Then the page saves just one thing/),
  ).toBeTruthy()
  expect(screen.getByText(/the page's path and title/).textContent).toMatch(
    /the page's path and title, such as \/how-to\/uber\/ when you open the Uber guide/,
  )
  expect(
    screen.getByText(
      /only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs and Umami's page counter\. No code on the page sends any of them your files/,
    ),
  ).toBeTruthy()
})

test('with page counting on, the visitor ID is one Umami makes, and nothing for it is stored on the device', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  page()
  expect(
    screen.getByText(
      'a visitor ID that Umami makes from a hash of your IP address and browser, so page views from one browser count as one visitor for about a month',
    ).tagName,
  ).toBe('LI')
  expect(screen.getByText(/stores nothing on your device for the visitor ID/)).toBeTruthy()
})

test('without a website ID the page says nothing is counted and offers no switch', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  expect(headings()).toEqual([
    'What leaves this tab',
    'Who runs OpenWrapped',
    'Your files',
    'GitHub lookups',
    'GitLab lookups',
    'Hacker News lookups',
    'Bluesky lookups',
    'Analytics',
    'Storage on your device',
    'Contact',
  ])
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(screen.queryByText(/umami/i)).toBeNull()
  expect(screen.queryByText(/how-to/)).toBeNull()
})

test('before the script runs, the box shows the state most visitors get: ticked and counted', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  staticPage()
  expect(toggle().checked).toBe(true)
  const line = document.getElementById(optOutIds.status)
  expect(line?.textContent).toBe(COUNTED)
  expect(screen.queryByRole('status')).toBeNull()
  wireOptOut(document)
  expect(screen.getByRole('status')).toBe(line)
})

test('the privacy page has no axe violations before the script runs', async () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  staticPage()
  expect(await violations()).toEqual([])
})

test('opting out sticks across page loads and can be switched back', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  page()
  fireEvent.click(toggle())
  expect(toggle().checked).toBe(false)
  expect(status()).toBe(OPTED_OUT)

  cleanup()
  page()
  expect(toggle().checked).toBe(false)
  expect(status()).toBe(OPTED_OUT)
  fireEvent.click(toggle())
  expect(toggle().checked).toBe(true)
  expect(status()).toBe(COUNTED)

  cleanup()
  page()
  expect(toggle().checked).toBe(true)
  expect(status()).toBe(COUNTED)
})

test('a browser that sends Do Not Track is told it is never counted', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  setDoNotTrack('1')
  page()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(document.getElementById(optOutIds.status)).toBeNull()
  expect(signal().hidden).toBe(false)
})

test('a browser that sends Global Privacy Control is told it is never counted', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  setGlobalPrivacyControl(true)
  page()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(document.getElementById(optOutIds.status)).toBeNull()
  expect(signal().hidden).toBe(false)
})

test('when the browser refuses to save the opt-out, the page says it will not last', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  page()
  fireEvent.click(toggle())
  expect(toggle().checked).toBe(false)
  expect(status()).toMatch(/couldn't save/i)
})

test('the privacy page has no axe violations, with page counting on and off', async () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  page()
  expect(await violations()).toEqual([])
  fireEvent.click(toggle())
  expect(await violations()).toEqual([])

  cleanup()
  setDoNotTrack('1')
  page()
  expect(await violations()).toEqual([])
  setDoNotTrack(null)

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  expect(await violations()).toEqual([])
})

test.each([
  ['GitHub', 'handle', '?github=octocat'],
  ['GitLab', 'username', '?gitlab=tanuki'],
  ['Hacker News', 'username', '?hackernews=dang'],
  ['Bluesky', 'handle', '?bluesky=name.bsky.social'],
])(
  'the privacy page says a %s lookup puts the %s in the page address, and where that address goes',
  (name, what, address) => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
    page()
    const section = screen.getByRole('heading', { level: 2, name: `${name} lookups` })
      .nextElementSibling?.textContent
    expect(section).toContain(
      `OpenWrapped doesn't store or count the ${what}. When a lookup works, the page puts the ${what} in its address, as in openwrapped.com/${address}. Your browser's history keeps that address like any other. Opening that address again, or a link like it that someone shared, runs the lookup with no typing. It also sends the whole address, ${what} included, to the host that serves openwrapped.com.`,
    )
  },
)

test('the privacy page says what a GitHub lookup sends, and that the policy allows GitHub', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  const lookups = screen.getByRole('heading', { level: 2, name: 'GitHub lookups' })
    .nextElementSibling?.textContent
  expect(lookups).toMatch(/only the handle and the year/)
  expect(lookups).toMatch(/sees your IP address and that the request came from OpenWrapped/)
  expect(lookups).toMatch(/OpenWrapped doesn't store or count the handle/)
  expect(lookups).not.toMatch(/it's gone/)
  expect(
    screen.getByText(
      /only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs\. No code/,
    ),
  ).toBeTruthy()
})

test("the privacy page says what a GitLab lookup sends, to whom, and links GitLab's privacy statement", () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  const section = screen.getByRole('heading', {
    level: 2,
    name: 'GitLab lookups',
  }).nextElementSibling
  assert(section)
  expect(section.textContent).toMatch(/gitlab\.com/)
  expect(section.textContent).toMatch(
    /only the username, the number GitLab gives the account, and the year/,
  )
  expect(section.textContent).toMatch(/no cookies/)
  expect(section.textContent).toMatch(
    /sees your IP address and that the request came from OpenWrapped/,
  )
  expect(section.textContent).toMatch(/OpenWrapped doesn't store or count the username/)
  expect(
    within(section as HTMLElement)
      .getByRole('link', { name: "GitLab's privacy statement" })
      .getAttribute('href'),
  ).toBe('https://about.gitlab.com/privacy/')
})

test("the privacy page says what a Hacker News lookup sends, that Algolia runs HN Search, and links Algolia's privacy policy", () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  const section = screen.getByRole('heading', {
    level: 2,
    name: 'Hacker News lookups',
  }).nextElementSibling
  assert(section)
  expect(section.textContent).toMatch(/hn\.algolia\.com/)
  expect(section.textContent).toMatch(/Algolia runs Hacker News Search/)
  expect(section.textContent).toMatch(/only the username and the start and end of the year/)
  expect(section.textContent).toMatch(/no cookies/)
  expect(section.textContent).toMatch(/Algolia sees your IP address/)
  expect(section.textContent).toMatch(/OpenWrapped doesn't store or count the username/)
  expect(
    within(section as HTMLElement)
      .getByRole('link', { name: "Algolia's privacy policy" })
      .getAttribute('href'),
  ).toBe('https://www.algolia.com/policies/privacy')
})

test("the privacy page says what a Bluesky lookup sends, that Bluesky Social PBC runs the AppView, and links Bluesky's privacy policy", () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  page()
  const section = screen.getByRole('heading', {
    level: 2,
    name: 'Bluesky lookups',
  }).nextElementSibling
  assert(section)
  expect(section.textContent).toMatch(/public\.api\.bsky\.app/)
  expect(section.textContent).toMatch(/Bluesky Social PBC runs it/)
  expect(section.textContent).toMatch(/only the handle, the kind of feed, the page size/)
  expect(section.textContent).toMatch(/at most 20 requests/)
  expect(section.textContent).toMatch(/no cookies/)
  expect(section.textContent).toMatch(/Bluesky sees your IP address/)
  expect(section.textContent).toMatch(/OpenWrapped doesn't store or count the handle/)
  expect(
    within(section as HTMLElement)
      .getByRole('link', { name: "Bluesky's privacy policy" })
      .getAttribute('href'),
  ).toBe('https://bsky.social/about/support/privacy-policy')
})

test('the footer names Spotify and every source as not affiliated, and the Wrapped trademark', () => {
  page()
  expect(screen.getByRole('contentinfo').textContent).toContain(
    'Not affiliated with Spotify, Netflix, Uber, DoorDash, Eventbrite, GitHub, GitLab, Hacker News, or Bluesky. Wrapped® is a registered trademark of Spotify AB.',
  )
})

test('who runs OpenWrapped names Spotify and every source as not affiliated, and the Wrapped trademark', () => {
  page()
  const section = screen.getByRole('heading', {
    level: 2,
    name: 'Who runs OpenWrapped',
  }).nextElementSibling
  assert(section)
  expect(section.textContent).toMatch(
    /not affiliated with Spotify, Netflix, Uber, DoorDash, Eventbrite, GitHub, GitLab, Hacker News, or Bluesky\. Wrapped® is a registered trademark of Spotify AB\. Questions about/,
  )
})

test.each([
  ['on', '00000000-0000-4000-8000-000000000000'],
  ['off', ''],
])('with counting %s, the page shows its own connect-src, one source per row', (_, id) => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', id)
  page()
  const fragment = screen.getByText(/the only outside servers it may connect to/).closest('figure')
  assert(fragment)
  const rows = within(fragment)
    .getAllByRole('listitem')
    .map((li) => li.textContent)
  expect(['connect-src', ...rows].join(' ')).toBe(cspFor(id)[1])
  // The What leaves this tab picker lights rows by these classes, one per radio value.
  expect(
    within(fragment)
      .getAllByRole('listitem')
      .map((li) => li.className),
  ).toEqual([
    'github',
    'github',
    'github',
    'gitlab',
    'gitlab',
    'hackernews',
    'bluesky',
    ...(id ? ['umami'] : []),
  ])
})

test('Your files shows the video and three cards made in a tab from sample exports', () => {
  page()
  const heading = screen.getByRole('heading', { level: 2, name: 'Your files' })
  const figure = heading.parentElement?.querySelector('figure')
  assert(figure)
  expect(figure.querySelectorAll('video')).toHaveLength(1)
  const cards = within(figure).getAllByRole('img')
  expect(cards).toHaveLength(3)
  for (const card of cards) expect(card.getAttribute('alt')).toMatch(/^A sample /)
})

const lookupCounted =
  ' The page counter also gets the action\'s name, "lookup", with the same details as a page view, but not the name you typed.'

test.each([
  [
    'on',
    '00000000-0000-4000-8000-000000000000',
    [
      'The action\'s name, "drop", with the same details as a page view, to the page counter. The counter gets it only if the file makes a wrap. Nothing from the file leaves your browser. Your browser reads the file and makes the video and cards on your device.',
      `The handle and the year, to api.github.com, which also sees your IP address.${lookupCounted}`,
      `The username, its account number and the year, to gitlab.com, which also sees your IP address.${lookupCounted}`,
      `The username and the year's start and end, to hn.algolia.com, which also sees your IP address.${lookupCounted}`,
      `The handle, and where in its feed to read next, to public.api.bsky.app, which also sees your IP address.${lookupCounted}`,
      'The page address with the handle in it, to the host that serves openwrapped.com, which also sees your IP address. A lookup that works puts its handle in the page address. Opening that address looks the handle up again and sends the same as a lookup you type. The page counter counts the visit but never gets the handle.',
      'Which page you opened, the page you came from, your browser, system, device, screen size, language and IP address, to the page counter. The counter turns the IP address into a rough location. When you open a sample, make a wrap from a handle or a file, or save a wrap, the counter also gets that action\'s name, such as "save", with the same details. It gets nothing about your service, handle or file.',
    ],
  ],
  [
    'off',
    '',
    [
      'Nothing. Your browser reads it and makes the video and cards on your device.',
      'The handle and the year, to api.github.com, which also sees your IP address.',
      'The username, its account number and the year, to gitlab.com, which also sees your IP address.',
      "The username and the year's start and end, to hn.algolia.com, which also sees your IP address.",
      'The handle, and where in its feed to read next, to public.api.bsky.app, which also sees your IP address.',
      'The page address with the handle in it, to the host that serves openwrapped.com, which also sees your IP address. A lookup that works puts its handle in the page address. Opening that address looks the handle up again and sends the same as a lookup you type.',
      'Nothing. No page on this site is counted.',
    ],
  ],
])('with counting %s, What leaves this tab says what each action sends', (_, id, said) => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', id)
  page()
  const picker = screen.getByRole('group', { name: 'Pick what you do on the site' })
  const radios = within(picker).getAllByRole<HTMLInputElement>('radio')
  expect(radios.map((r) => r.checked)).toEqual([true, false, false, false, false, false, false])
  // global.css lights the connect-src rows by these values.
  expect(radios.map((r) => r.value)).toEqual([
    'file',
    'github',
    'gitlab',
    'hackernews',
    'bluesky',
    'link',
    'umami',
  ])
  expect([...picker.querySelectorAll('.answer')].map((a) => a.textContent)).toEqual(said)
})

test('with counting on, every row whose action sends an event names the page counter', () => {
  for (const leave of leaves(true)) expect(answer(leave), leave.value).toContain('page counter')
})
