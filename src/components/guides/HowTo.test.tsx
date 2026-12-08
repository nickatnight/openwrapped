// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import Papa from 'papaparse'
import { afterEach, assert, expect, test, vi } from 'vitest'

import { FaqPage } from '@/components/faq/FaqPage'
import { PrivacyPage } from '@/components/privacy/PrivacyPage'
import { doordash, eventbrite, lyft, netflix, uber } from '@/lib/vendors'
import { fetchBluesky } from '@/lib/vendors/bluesky'
import { hnPage } from '@/lib/vendors/fixtures'
import { fetchHackerNews } from '@/lib/vendors/hackernews'
import { parseBlueskyHandle, parseHackerNewsHandle } from '@/lib/vendors/handles'
import { year } from '@/lib/year'
import type { Vendor } from '@/types/domain'

import { HowToBluesky } from './HowToBluesky'
import { HowToDoorDash } from './HowToDoorDash'
import { HowToEventbrite } from './HowToEventbrite'
import { HowToHackerNews } from './HowToHackerNews'
import { HowToLyft } from './HowToLyft'
import { HowToNetflix } from './HowToNetflix'
import { HowToUber } from './HowToUber'

// The first text after the code in document order, so a chip inside a link or emphasis is still checked.
const textAfter = (code: Element) => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  walker.currentNode = code
  let next = walker.nextNode()
  while (next && code.contains(next)) next = walker.nextNode()
  return next?.textContent ?? ''
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

test.each<[string, () => ReactNode]>([
  ['the Bluesky guide', () => <HowToBluesky />],
  ['the DoorDash guide', () => <HowToDoorDash />],
  ['the Eventbrite guide', () => <HowToEventbrite />],
  ['the Hacker News guide', () => <HowToHackerNews />],
  ['the Lyft guide', () => <HowToLyft />],
  ['the Netflix guide', () => <HowToNetflix />],
  ['the Uber guide', () => <HowToUber />],
  ['the privacy page', () => <PrivacyPage />],
  ['the FAQ', () => <FaqPage />],
])(
  'on %s no code is directly followed by punctuation, which a line could start with',
  (_, page) => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
    render(page())
    const codes = [...document.querySelectorAll('code')]
    expect(codes.length).toBeGreaterThan(0)
    expect(
      codes
        .filter((code) => /^[.,;:!?)\]"”’]/.test(textAfter(code)))
        .map((code) => `${code.textContent}${textAfter(code).slice(0, 20)}`),
    ).toEqual([])
  },
)

test.each<[string, () => ReactNode, string]>([
  ['the Bluesky guide', () => <HowToBluesky />, 'bluesky'],
  ['the DoorDash guide', () => <HowToDoorDash />, 'doordash'],
  ['the Eventbrite guide', () => <HowToEventbrite />, 'eventbrite'],
  ['the Hacker News guide', () => <HowToHackerNews />, 'hacker-news'],
  ['the Lyft guide', () => <HowToLyft />, 'lyft'],
  ['the Netflix guide', () => <HowToNetflix />, 'netflix'],
  ['the Uber guide', () => <HowToUber />, 'uber'],
])(
  '%s opens with its sample wrap playing in the title and a Make your wrap button, and closes on its last card',
  (_, page, dir) => {
    render(page())
    const base = import.meta.env.BASE_URL
    const buttons = screen.getAllByRole('link', { name: 'Make your wrap' })
    expect(buttons.map((a) => a.getAttribute('href'))).toEqual([base, base])
    const [first] = buttons
    const firstSection = screen.getAllByRole('heading', { level: 2 })[0]
    assert(first && firstSection)
    expect(
      first.compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const video = screen.getByRole('heading', { level: 1 }).querySelector('video')
    assert(video)
    expect(video.getAttribute('poster')).toBe(`${base}samples/${dir}/clip.webp`)
    const source = video.querySelector('source')
    expect(source?.getAttribute('src')).toBe(`${base}samples/${dir}/clip.mp4`)
    // Under reduced motion the source does not match, so the poster stays still.
    expect(source?.getAttribute('media')).toBe('(prefers-reduced-motion: no-preference)')
    expect(video.muted && video.loop && video.autoplay && video.playsInline).toBe(true)
    const closing = screen.getByRole('heading', { level: 2, name: 'Make your wrap' })
    const end = within(closing.parentElement as HTMLElement).getByRole('img', {
      name: /^The last card of a sample .+ wrap: .+ 2026; /,
    })
    expect(end.getAttribute('src')).toBe(`${base}samples/${dir}/end.webp`)
    const paragraph = closing.nextElementSibling
    assert(paragraph instanceof HTMLElement)
    expect(within(paragraph).queryByRole('link', { name: 'home page' })).toBeNull()
  },
)

test.each<[string, () => ReactNode, string[]]>([
  [
    'the Bluesky guide',
    () => <HowToBluesky />,
    ['Posts', 'Likes on your top post', 'Top hashtags', 'Busiest month'],
  ],
  [
    'the DoorDash guide',
    () => <HowToDoorDash />,
    ['Orders placed', 'Spent on food', 'Top restaurants', 'Most ordered'],
  ],
  [
    'the Eventbrite guide',
    () => <HowToEventbrite />,
    ['Events', 'Spent on tickets', 'Top venues', 'Busiest month'],
  ],
  [
    'the Hacker News guide',
    () => <HowToHackerNews />,
    ['Stories', 'Points on your top story', 'Busiest month', 'Late-night posts'],
  ],
  [
    'the Lyft guide',
    () => <HowToLyft />,
    ['Rides taken', 'Time in a Lyft', 'Top cities', 'Longest ride'],
  ],
  [
    'the Netflix guide',
    () => <HowToNetflix />,
    ['Hours watched', 'Top shows', 'Late-night sessions', 'Favorite device'],
  ],
  [
    'the Uber guide',
    () => <HowToUber />,
    ['Rides taken', 'Miles traveled', 'Top cities', 'Late-night rides'],
  ],
])('%s lets you pick each card the wrap makes, the first picked', (_, page, titles) => {
  render(page())
  const picker = screen.getByRole('group', { name: 'Pick a card to light the columns it reads' })
  const radios = within(picker).getAllByRole('radio')
  expect(radios.map((r) => (r as HTMLInputElement).checked)).toEqual([true, false, false, false])
  expect(
    within(picker)
      .getAllByRole('img')
      .map((i) => i.getAttribute('alt')?.split(',')[0]),
  ).toEqual(titles)
})

test.each<[string, () => ReactNode, Vendor]>([
  ['the DoorDash guide', () => <HowToDoorDash />, doordash],
  ['the Lyft guide', () => <HowToLyft />, lyft],
  ['the Netflix guide', () => <HowToNetflix />, netflix],
  ['the Uber guide', () => <HowToUber />, uber],
])('%s shows export rows the wrap reads into the cards it shows', async (_, page, vendor) => {
  render(page())
  const table = screen.getByRole('table')
  const name = table.closest('[data-ui]')?.querySelector('.sheet-name')?.textContent ?? ''
  const cells = (row: Element) =>
    [...row.children].filter((c) => !c.classList.contains('more')).map((c) => c.textContent ?? '')
  const [head, ...rows] = [...table.querySelectorAll('tr')].map(cells)
  const file = Papa.unparse({ fields: head ?? [], data: rows })
  const made = (await vendor.wrap({ [name]: file }, year)).slides.map((s) => s.title)
  const picker = screen.getByRole('group', { name: 'Pick a card to light the columns it reads' })
  const shown = within(picker)
    .getAllByRole('img')
    .map((i) => i.getAttribute('alt')?.split(',')[0])
  expect(made).toEqual(expect.arrayContaining(shown))
})

test.each<[string, () => ReactNode, Vendor]>([
  ['the DoorDash guide', () => <HowToDoorDash />, doordash],
  ['the Lyft guide', () => <HowToLyft />, lyft],
  ['the Netflix guide', () => <HowToNetflix />, netflix],
  ['the Uber guide', () => <HowToUber />, uber],
])(
  '%s lights every column its wrap reads: the lit columns alone make the same wrap',
  async (_, page, vendor) => {
    render(page())
    const table = screen.getByRole('table')
    const name = table.closest('[data-ui]')?.querySelector('.sheet-name')?.textContent ?? ''
    const head = [...table.querySelectorAll('thead th:not(.more)')]
    const rows = [...table.querySelectorAll('tbody tr')].map((tr) =>
      [...tr.querySelectorAll('td:not(.more)')].map((td) => td.textContent ?? ''),
    )
    const csv = (keep: (i: number) => boolean) =>
      Papa.unparse({
        fields: head.flatMap((th, i) => (keep(i) ? [th.textContent ?? ''] : [])),
        data: rows.map((row) => row.filter((_, i) => keep(i))),
      })
    const lit = (i: number) => head[i]?.classList.contains('read') ?? false
    expect(await vendor.wrap({ [name]: csv(lit) }, year)).toEqual(
      await vendor.wrap({ [name]: csv(() => true) }, year),
    )
  },
)

test('the Hacker News guide lights every field the lookup reads: story hits with only those fields make a wrap', async () => {
  render(<HowToHackerNews />)
  const table = screen.getByRole('table')
  const head = [...table.querySelectorAll('thead th:not(.more)')]
  const lit = head.filter((th) => th.classList.contains('read')).map((th) => th.textContent ?? '')
  // How HN Search sends each field: objectID and title as strings, the rest as numbers.
  const asSent: Record<string, (cell: string) => unknown> = {
    objectID: String,
    title: String,
    points: Number,
    created_at_i: Number,
  }
  const hits = [...table.querySelectorAll('tbody tr')].map((tr) => {
    const cells = [...tr.querySelectorAll('td:not(.more)')].map((td) => td.textContent ?? '')
    return Object.fromEntries(
      lit.map((field) => [
        field,
        asSent[field]?.(cells[head.findIndex((th) => th.textContent === field)] ?? ''),
      ]),
    )
  })
  const get = async (url: string) => {
    const story = new URL(url).searchParams.get('tags')?.startsWith('story,')
    return new Response(JSON.stringify(hnPage(story ? hits : [])))
  }
  const handle = parseHackerNewsHandle('tptacek')
  assert(handle)
  const slides = await fetchHackerNews(handle, year, get)
  expect(slides.find((s) => s.title === 'Stories')).toMatchObject({ value: hits.length })
  expect(slides.find((s) => s.title === 'Points on your top story')).toMatchObject({
    value: Math.max(...hits.map((h) => Number(h.points))),
  })
})

test('the Bluesky guide lights every field the lookup reads: feed posts with only those fields make a wrap', async () => {
  render(<HowToBluesky />)
  const table = screen.getByRole('table')
  const head = [...table.querySelectorAll('thead th:not(.more)')].map((th) => ({
    field: th.textContent ?? '',
    lit: th.classList.contains('read'),
  }))
  // How Bluesky sends each field: a reply as an object, hashtags as tag facets, counts as numbers.
  const asSent: Record<string, (cell: string) => unknown> = {
    'record.reply': (cell) => (cell ? {} : undefined),
    'record.facets': (cell) => [
      { features: [{ $type: 'app.bsky.richtext.facet#tag', tag: cell.replace(/^#/, '') }] },
    ],
    likeCount: Number,
    repostCount: Number,
  }
  const rows = [...table.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td:not(.more)')].map((td) => td.textContent ?? ''),
  )
  const feed = rows.map((cells) => {
    const post: Record<string, unknown> = {}
    const parts: Record<string, Record<string, unknown>> = { author: {}, record: {} }
    head.forEach(({ field, lit }, i) => {
      if (!lit) return
      const value = (asSent[field] ?? String)(cells[i] ?? '')
      const [outer = '', inner] = field.split('.')
      const part = parts[outer]
      if (inner && part) part[inner] = value
      else post[outer] = value
    })
    return { post: { ...post, ...parts } }
  })
  const column = (field: string) => (cells: string[]) =>
    cells[head.findIndex((h) => h.field === field)] ?? ''
  const handle = parseBlueskyHandle(column('author.handle')(rows[0] ?? []))
  assert(handle)
  const slides = await fetchBluesky(
    handle,
    year,
    async () => new Response(JSON.stringify({ feed })),
  )
  const replies = rows.filter(column('record.reply')).length
  expect(slides.find((s) => s.title === 'Posts')).toMatchObject({
    value: rows.length - replies,
  })
  expect(slides.find((s) => s.title === 'Likes on your top post')).toMatchObject({
    value: Math.max(...rows.map((cells) => Number(column('likeCount')(cells)))),
  })
  expect(slides.find((s) => s.title === 'Top hashtags')).toBeDefined()
})

test.each([
  ['Netflix', netflix, HowToNetflix, /up to 30 days/i, /up to 30 days/i],
  ['Uber', uber, HowToUber, /Privacy Center[\s\S]*Download Your Data/, /Uber's Privacy Center/],
  ['DoorDash', doordash, HowToDoorDash, /emails you when/i, /^Emailed when/],
  ['Eventbrite', eventbrite, HowToEventbrite, /emails you a ZIP/i, /^Emailed as a ZIP/],
  [
    'Lyft',
    lyft,
    HowToLyft,
    /emails you a download link, usually within a few hours/i,
    /^Emailed within a few hours$/,
  ],
])(
  "the home page's line on how %s's export arrives is what its guide says",
  (_, vendor, Guide, guideSays, homeSays) => {
    render(<Guide />)
    expect(document.body.textContent).toMatch(guideSays)
    expect(vendor.delivery).toMatch(homeSays)
  },
)
