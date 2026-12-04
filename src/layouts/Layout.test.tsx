// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { Layout } from './Layout'

const base = import.meta.env.BASE_URL

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.resetModules()
})

const hrefs = (scope: HTMLElement) =>
  Object.fromEntries(
    within(scope)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  )

test('the header links home, to the export steps, the FAQ, the privacy page and the source code', () => {
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(hrefs(screen.getByRole('banner'))).toEqual({
    OpenWrapped: base,
    'Get your data': `${base}#export`,
    FAQ: `${base}faq/`,
    Privacy: `${base}privacy/`,
    'Fork me on GitHub': 'https://github.com/nickatnight/openwrapped',
  })
})

test.each(['home', 'faq', 'privacy'] as const)(
  'the %s page shows one fork me link to the repo, last in the header, in the same tab',
  (page) => {
    render(
      <Layout page={page}>
        <main />
      </Layout>,
    )
    const fork = screen.getByRole('link', { name: 'Fork me on GitHub' })
    expect(fork.getAttribute('href')).toBe('https://github.com/nickatnight/openwrapped')
    expect(fork.hasAttribute('target')).toBe(false)
    expect(within(screen.getByRole('banner')).getAllByRole('link').at(-1)).toBe(fork)
  },
)

test('the footer links to the FAQ and the privacy page', () => {
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(hrefs(screen.getByRole('contentinfo'))).toMatchObject({
    FAQ: `${base}faq/`,
    Privacy: `${base}privacy/`,
  })
})

test('the footer closes with the facts, then the name, then its links and the copyright', () => {
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  const lines = [...screen.getByRole('contentinfo').querySelectorAll('p, nav')].map((el) =>
    el.textContent?.slice(0, 24),
  )
  expect(lines).toEqual([
    'Your files are read in t',
    'Not affiliated with Spot',
    'Open source under the MI',
    'OpenWrapped',
    'FAQPrivacy',
    '© 2026 OpenWrapped',
  ])
})

test('the footer carries one 2026 copyright line', () => {
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(within(screen.getByRole('contentinfo')).getAllByText('© 2026 OpenWrapped')).toHaveLength(1)
})

test('the footer promises no tracking only when nothing is counted', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  const counted = screen.getByRole('contentinfo').textContent
  expect(counted).toMatch(/No accounts, no cookies, only page and action counts\./)
  expect(counted).not.toMatch(/personal data/)
  expect(counted).not.toMatch(/no (analytics|tracking)/i)

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(screen.getByRole('contentinfo').textContent).toMatch(
    /No accounts, no cookies, no tracking\./,
  )
})

test('the current page is marked in the header and the footer, and nothing else is', () => {
  const current = () =>
    screen
      .getAllByRole('link')
      .filter((a) => a.getAttribute('aria-current') === 'page')
      .map((a) => [a.textContent, a.closest('header, footer')?.tagName])
  render(
    <Layout page="privacy">
      <main />
    </Layout>,
  )
  expect(current()).toEqual([
    ['Privacy', 'HEADER'],
    ['Privacy', 'FOOTER'],
  ])

  cleanup()
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(current()).toEqual([
    ['FAQ', 'HEADER'],
    ['FAQ', 'FOOTER'],
  ])

  cleanup()
  render(
    <Layout page="home">
      <main />
    </Layout>,
  )
  expect(current()).toEqual([])
})

test('on the home page the wordmark is not a link, so clicking it cannot reload away a wrap', () => {
  render(
    <Layout page="home">
      <main />
    </Layout>,
  )
  const banner = screen.getByRole('banner')
  expect(within(banner).getByText('OpenWrapped').closest('a')).toBeNull()
  expect(
    within(banner)
      .getAllByRole('link')
      .map((a) => a.textContent),
  ).toEqual(['Get your data', 'FAQ', 'Privacy', 'Fork me on GitHub'])
})

test('the header shows the favicon as a decorative logo inside the wordmark, linked home only off the home page', () => {
  const logo = () => {
    const wordmark = within(screen.getByRole('banner')).getByText('OpenWrapped')
    const img = within(wordmark).getByRole('presentation')
    expect(wordmark.firstChild).toBe(img)
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('src')).toBe(`${base}favicon.svg`)
    return img
  }
  render(
    <Layout page="home">
      <main />
    </Layout>,
  )
  expect(logo().closest('a')).toBeNull()

  cleanup()
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  expect(logo().closest('a')?.getAttribute('href')).toBe(base)
})

test('the header logo follows the build base, so sub-path hosting still finds it', async () => {
  vi.stubEnv('BASE_URL', './')
  vi.resetModules()
  const { Layout } = await import('./Layout')
  render(
    <Layout page="faq">
      <main />
    </Layout>,
  )
  const wordmark = within(screen.getByRole('banner')).getByText('OpenWrapped')
  expect(within(wordmark).getByRole('presentation').getAttribute('src')).toBe('./favicon.svg')
})

test('on the home page Get your data is a pure fragment link, so it scrolls instead of reloading away a wrap', () => {
  render(
    <Layout page="home">
      <main />
    </Layout>,
  )
  expect(
    within(screen.getByRole('banner'))
      .getByRole('link', { name: 'Get your data' })
      .getAttribute('href'),
  ).toBe('#export')
})
