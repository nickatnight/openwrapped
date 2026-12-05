// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { PrivacyPage } from '@/components/privacy/PrivacyPage'
import { answer, leaves } from '@/components/ui/leaves'
import { Layout } from '@/layouts/Layout'
import { vendors } from '@/lib/vendors'
import {
  bskyNotFound,
  bskyOptOut,
  bskyPage,
  bskyPost,
  bskyRepost,
  gitlabOpened,
  gitlabProjects,
  gitlabPush,
  gitlabUser,
  hnComment,
  hnPage,
  hnStory,
  netflixCsv,
  netflixHouseholdCsv,
  uberEats,
  uberEatsCsv,
  uberTrips,
  uberTripsCsv,
} from '@/lib/vendors/fixtures'
import { forgetGithubLookups } from '@/lib/vendors/github'
import { handleSources } from '@/lib/vendors/handles'
import { sampleNames } from '@/lib/vendors/samples'

import App from './App'
import { holds, stage } from './holds'

const fileDrag = { dataTransfer: { types: ['Files'] } }

const getDropZone = () => screen.getByRole('group', { name: /drop export zips/i })

const badUberTrips = uberTrips([
  {
    status: 'completed',
    begintrip_timestamp_local: '2026-03-01 02:05:00',
    original_fare_local: '20.00',
    currency_code: '$',
  },
])

let scrolledTo: Element[] = []
beforeEach(() => {
  scrolledTo = []
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolledTo.push(this)
  }
  vi.stubGlobal('fetch', () => Promise.reject(new Error('unexpected network call')))
  history.replaceState(null, '', '/')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  forgetGithubLookups()
})

test('dropping a Netflix export shows its wrap', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const zip = zipSync({
    'netflix-report/CONTENT_INTERACTION/ViewingActivity.csv': strToU8(netflixCsv),
  })
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([zip], 'netflix.zip')] },
  })

  const heading = await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  const section = heading.closest('section')
  assert(section)
  const slides = within(section)
    .getAllByRole('article')
    .map((a) => [
      within(a).getByRole('heading').textContent,
      a.querySelector('.value')?.textContent,
      a.querySelector('.detail')?.textContent,
    ])
  expect(slides).toEqual([
    ['Hours watched', '2', '3 viewing sessions'],
    ['Top shows', 'Stranger Things', '1. Stranger Things (2 sessions)\n2. The Bear (1 sessions)'],
    ['Late-night sessions', '1', 'Started between midnight and 4am'],
    ['Favorite device', 'Apple TV', undefined],
  ])
})

test('a wrap shows its video studio with no click, and its stats only as text for screen readers', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  const netflix = await sectionNamed('Netflix 2026')
  const exportButton = await within(netflix).findByRole('button', { name: 'Export MP4' })
  // The actions come first after the preview, so they also come first in tab order.
  const size = within(netflix).getByRole('combobox', { name: 'Size' })
  expect(exportButton.compareDocumentPosition(size) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const preview = within(netflix).getByRole('img', { name: 'Netflix 2026 video preview' })
  expect(within(netflix).queryByText('Make a video')).toBeNull()
  expect(netflix.querySelector('details')).toBeNull()
  const stats = within(netflix).getAllByRole('article')
  expect(stats.map((a) => within(a).getByRole('heading', { level: 3 }).textContent)).toEqual([
    'Hours watched',
    'Top shows',
    'Late-night sessions',
    'Favorite device',
  ])
  for (const a of stats) expect(a.closest('.visually-hidden')).toBeTruthy()
  const description = document.getElementById(String(preview.getAttribute('aria-describedby')))
  for (const a of stats) expect(description?.contains(a)).toBe(true)
})

test('the page brings the results into view after a load', async () => {
  render(<App holds={holds()} stage={stage()} />)
  expect(scrolledTo).toEqual([])
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  const heading = await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  await waitFor(() => expect(scrolledTo.some((el) => el.contains(heading))).toBe(true))
})

test('a malformed Uber currency shows an error on that wrap and keeps the page', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([badUberTrips], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })

  const uber = (await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })).closest(
    'section',
  )
  assert(uber)
  expect(within(uber).getByRole('alert').textContent).toMatch(/^Couldn't read this export: .*\$/)
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('the file picker accepts, and its hint names, ZIPs and every loose file type a source reads', () => {
  render(<App holds={holds()} stage={stage()} />)
  const input = screen.getByLabelText<HTMLInputElement>(/drop export zips/i)
  const hint = getDropZone().querySelector('.drop-hint')?.textContent ?? ''
  expect(input.accept.split(',')).toContain('.zip')
  expect(hint).toContain('ZIP')
  for (const { name, filePattern } of vendors) {
    const type = filePattern.source.match(/\\\.(\w+)\$$/)?.[1]
    assert(type, `${name}'s file pattern names no file type`)
    expect(input.accept.split(',')).toContain(`.${type}`)
    expect(hint).toContain(type.toUpperCase())
  }
})

test('dropping files onto the drop zone reads them like picking them', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('the drop zone returns to idle after files are dropped on it', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
  expect(within(dropZone).getByText(/drop export zips/i)).toBeTruthy()
})

test('a drag after a drop still resets when it leaves', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('while files are read, Choose files stays in place, keeps focus and opens nothing', async () => {
  const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  const button = within(dropZone).getByRole('button', { name: 'Choose files' })
  button.focus()
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  // One synchronous check of the reading render: the read is quick, so it may be over by the next await.
  await waitFor(() => {
    expect(within(dropZone).getByText('Reading your files…')).toBeTruthy()
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(button)
    fireEvent.click(button)
    expect(click).not.toHaveBeenCalled()
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(button.hasAttribute('aria-disabled')).toBe(false)
})

const exportSection = () => {
  const section = screen
    .getByRole('heading', { level: 2, name: 'Have a data export?' })
    .closest('section')
  assert(section)
  return section
}

test('beside the drop zone, each export service links its guide and says how long its export takes', () => {
  render(<App holds={holds()} stage={stage()} />)
  const list = within(exportSection()).getByRole('list')
  const links = within(list).getAllByRole('link')
  expect(links.map((a) => a.getAttribute('href'))).toEqual(
    vendors.map((v) => `${import.meta.env.BASE_URL}${v.guide}`),
  )
  // A screen reader hears the service, a pause, then how its export arrives, as its guide says.
  for (const name of [
    'Netflix: Arrives in up to 30 days',
    "Uber: Download it from Uber's Privacy Center",
    "DoorDash: Emailed when it's ready",
    "Eventbrite: Emailed as a ZIP when it's ready",
  ])
    expect(within(list).getByRole('link', { name })).toBeTruthy()
})

test('the export section says the handle sources need no export, and links each one with a guide', () => {
  render(<App holds={holds()} stage={stage()} />)
  const section = exportSection()
  expect(section.textContent).toContain(
    'GitHub, GitLab, Hacker News, and Bluesky need no export. Type your handle at the top of the page.',
  )
  const guided = handleSources.filter((s) => s.guide)
  expect(guided.map((s) => s.name)).toEqual(['Hacker News', 'Bluesky'])
  for (const { name, guide } of guided)
    expect(within(section).getByRole('link', { name }).getAttribute('href')).toBe(
      `${import.meta.env.BASE_URL}${guide}`,
    )
})

test.each([
  ['on', '00000000-0000-4000-8000-000000000000'],
  ['off', ''],
])(
  "with counting %s, the home table of what leaves this tab has the Privacy page's rows",
  (_, id) => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', id)
    render(<App holds={holds()} stage={stage()} />)
    const table = screen.getByRole('table', { name: 'What each action sends, and where' })
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['When you', 'What leaves your browser', 'Where it goes'])
    const rows = leaves(id !== '')
    const home = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((tr) => [...tr.children].map((cell) => cell.textContent ?? ''))
    // Checked against leaves() itself, not cells(), so a fact the table stops showing fails here.
    expect(home.map(([action]) => action)).toEqual(rows.map((r) => r.action))
    for (const [i, r] of rows.entries()) {
      const [, what = '', where = ''] = home[i] ?? []
      expect(what).toContain(r.what.replace(/\.$/, ''))
      if (r.more) expect(what).toContain(r.more)
      expect(where.toLowerCase()).toBe((r.to ?? 'Nowhere').toLowerCase())
    }
    cleanup()
    render(<PrivacyPage />)
    const picker = screen.getByRole('group', { name: 'Pick what you do on the site' })
    expect([...picker.querySelectorAll('.action')].map((a) => a.textContent)).toEqual(
      rows.map((r) => r.action),
    )
    expect([...picker.querySelectorAll('.answer')].map((a) => a.textContent)).toEqual(
      rows.map(answer),
    )
  },
)

test('the table of what leaves this tab links the Privacy page and offers a sample wrap', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const section = screen
    .getByRole('heading', { level: 2, name: 'What leaves this tab' })
    .closest('section')
  assert(section)
  expect(
    within(section).getByRole('link', { name: 'Read the privacy page' }).getAttribute('href'),
  ).toBe(`${import.meta.env.BASE_URL}privacy/`)
  fireEvent.click(within(section).getByRole('button', { name: 'See a sample wrap' }))
  expect(await sectionNamed('Sample Netflix 2026')).toBeTruthy()
})

test('the drop zone says it is reading while files load', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(within(dropZone).getByText(/reading/i)).toBeTruthy()
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(within(dropZone).queryByText(/reading/i)).toBeNull()
})

test('the sample playing in the hero is not mistaken for a real wrap', () => {
  render(<App holds={holds()} stage={stage()} />)
  expect(screen.queryAllByRole('heading', { level: 2, name: /2026/ })).toEqual([])
  expect(screen.queryAllByRole('article')).toEqual([])
})

test('the handle form carries the label the FAQ and the Hacker News guide point to', () => {
  render(<App holds={holds()} stage={stage()} />)
  expect(screen.getByRole('group', { name: 'Or try it with your handle' })).toBeTruthy()
})

test('the hero reads headline, See a sample wrap, the handle form and the privacy line, and the drop zone comes after it', () => {
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  const order = [
    screen.getByRole('heading', { level: 1 }),
    within(hero).getByRole('button', { name: 'See a sample wrap' }),
    within(hero).getByRole('textbox'),
    within(hero).getByText(/^It all runs in this tab\./),
    getDropZone(),
  ]
  expect(hero.contains(getDropZone())).toBe(false)
  order.reduce((before, el) => {
    expect(before.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    return el
  })
})

test('the playing wrap beside the headline is one picture to screen readers, naming every card it shows', () => {
  render(<App holds={holds()} stage={stage()} />)
  const wrap = screen.getByRole('img', { name: /^A sample Netflix wrap, with these cards:/ })
  expect(wrap.getAttribute('aria-label')).toBe(
    'A sample Netflix wrap, with these cards: Hours watched, 188; Top shows, Harbor Lights; Late-night sessions, 23; Favorite device, Smart TV; and an end card, Netflix 2026.',
  )
  const cards = [...wrap.querySelectorAll('img')]
  expect(cards.map((img) => img.getAttribute('src'))).toEqual([
    '/samples/netflix/hours-watched.webp',
    '/samples/netflix/top-shows.webp',
    '/samples/netflix/late-night-sessions.webp',
    '/samples/netflix/favorite-device.webp',
    '/samples/netflix/end.webp',
  ])
  expect(cards.map((img) => img.getAttribute('alt'))).toEqual(['', '', '', '', ''])
})

test('the headline reads as one sentence, with the year in it', () => {
  render(<App holds={holds()} stage={stage()} />)
  expect(screen.getByRole('heading', { level: 1, name: 'Your 2026, wrapped.' })).toBeTruthy()
})

test('See a sample wrap in the hero opens the Netflix sample in one tap, with no file and no network call', async () => {
  const fetch = vi.fn(() => Promise.reject(new Error('unexpected network call')))
  vi.stubGlobal('fetch', fetch)
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  const button = within(hero).getByRole('button', { name: 'See a sample wrap' })
  expect(button.nextElementSibling?.textContent).toBe('No file, no sign-up.')
  fireEvent.click(button)
  const section = await sectionNamed('Sample Netflix 2026')
  expect(await within(section).findByRole('button', { name: 'Export MP4' })).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

test('a sample wrap offers no Copy link, since its address holds no handle', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  fireEvent.click(within(hero).getByRole('button', { name: 'See a sample wrap' }))
  const section = await sectionNamed('Sample Netflix 2026')
  await within(section).findByRole('button', { name: 'Export MP4' })
  expect(within(section).queryByRole('button', { name: 'Copy link' })).toBeNull()
})

test("the drop zone's Choose files button opens the file picker", () => {
  const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.click(within(getDropZone()).getByRole('button', { name: 'Choose files' }))
  expect(click.mock.contexts).toEqual([
    screen.getByLabelText(/drop export zips/i, { selector: 'input' }),
  ])
})

test('the header and footer links lead to the drop zone, with a guide for every export service', () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  const [href, ...others] = screen
    .getAllByRole('link', { name: /get your data/i })
    .map((a) => a.getAttribute('href'))
  assert(href)
  expect(others).toEqual([href])
  const target = document.querySelector<HTMLElement>(href)
  assert(target)
  expect(target.contains(getDropZone())).toBe(true)
  for (const { name, guide } of vendors)
    expect(
      within(target)
        .getAllByRole('link')
        .some(
          (a) =>
            a.textContent?.includes(name) &&
            a.getAttribute('href') === `${import.meta.env.BASE_URL}${guide}`,
        ),
      name,
    ).toBe(true)
})

test('How it works names its three steps, then shows two last cards, each named by what it says', () => {
  render(<App holds={holds()} stage={stage()} />)
  const section = screen.getByRole('heading', { level: 2, name: 'How it works' }).closest('section')
  assert(section)
  const steps = within(section).getAllByRole('listitem')
  expect(steps.map((li) => within(li).getByRole('heading', { level: 3 }).textContent)).toEqual([
    'Pick a source',
    'Watch it play',
    'Save it and share it',
  ])
  expect(steps[0]?.textContent).toContain(
    'Open a sample, type a GitHub, GitLab, Hacker News, or Bluesky handle, or drop a data export from Netflix, Uber, DoorDash, or Eventbrite.',
  )
  expect(steps[1]?.textContent).toContain('never uploads your files')
  expect(steps[2]?.textContent).toMatch(/MP4.*PNG/)
  expect(
    within(section)
      .getAllByRole('img')
      .map((img) => img.getAttribute('alt')),
  ).toEqual([
    expect.stringMatching(/^The last card of a sample Uber wrap: /),
    expect.stringMatching(/^The last card of a sample Hacker News wrap: /),
  ])
})

test('the drop zone stays ready while the drag moves over its own text', () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, fileDrag)
  const title = within(dropZone).getByText(/let go/i)
  fireEvent.dragEnter(title, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeTruthy()
  fireEvent.dragLeave(title, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('a drag that starts on the choose-files button and leaves without dropping resets the zone', () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  const button = within(dropZone).getByRole('button', { name: 'Choose files' })
  fireEvent.dragEnter(button, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(button, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging text over the drop zone does not offer to read it', () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, { dataTransfer: { types: ['text/plain'] } })
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('a leave without a matching enter does not stick a later file drag', () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragLeave(dropZone, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging files over the drop zone shows it is ready to take them', () => {
  render(<App holds={holds()} stage={stage()} />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, fileDrag)
  expect(within(dropZone).getByText(/let go/i)).toBeTruthy()
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
  expect(screen.getByLabelText(/drop export zips/i, { selector: 'input' })).toBeTruthy()
})

test('a file with no supported export says so', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File(['hello'], 'notes.txt')] },
  })
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toMatch(/^Didn't find a supported export in that file\./)
  expect(alert.textContent).toMatch(
    /Open your service's guide in this section to see which file to drop\.$/,
  )
  // "In this section" holds only where the guides are.
  expect(exportSection().contains(alert)).toBe(true)
})

test('a corrupt ZIP says the file could not be read', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File(['not a zip'], 'export.zip')] },
  })
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Couldn't read that file: /)
})

// jsdom never loads media, so axe's media preload would wait out its timeout on any clip a wrap's studio holds.
const violations = async () =>
  (await axe.run(document.body, { preload: { assets: ['cssom'] } })).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )

test('the page has no axe violations before and after a drop', async () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  expect(await violations()).toEqual([])

  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([badUberTrips], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })
  const netflix = (await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })).closest(
    'section',
  )
  assert(netflix)
  await within(netflix).findByRole('combobox', { name: 'Size' })
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(await violations()).toEqual([])
})

test('dropping the two loose Uber CSVs shows rides and Eats in one Uber wrap', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([uberTripsCsv], 'rider_lifetime_trips-0.csv'),
        new File([uberEatsCsv], 'eats_order_details-0.csv'),
      ],
    },
  })

  const uber = (await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })).closest(
    'section',
  )
  assert(uber)
  const slides = within(uber)
    .getAllByRole('article')
    .map((a) => [
      within(a).getByRole('heading').textContent,
      a.querySelector('.value')?.textContent,
    ])
  expect(slides).toEqual([
    ['Rides taken', '3'],
    ['Miles traveled', '10'],
    ['Top cities', 'San Francisco'],
    ['Late-night rides', '1'],
    ['Uber Eats orders', '2'],
  ])
  expect(screen.getAllByRole('heading', { level: 2, name: /2026/ })).toHaveLength(1)
  expect(await violations()).toEqual([])
})

test('rides and Eats can each have a busiest day, and both show', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<App holds={holds()} stage={stage()} />)
  const ride = {
    status: 'completed',
    begintrip_timestamp_local: '2026-06-01 12:00:00',
    original_fare_local: '10.00',
    currency_code: 'USD',
  }
  const order = (id: string) => ({
    Request_Time_Local: '2026-06-02 19:00:00',
    Order_Status: 'completed',
    Order_Price: '20.00',
    Currency: 'USD',
    Order_UUID: id,
  })
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([uberTrips([ride, ride, ride])], 'rider_lifetime_trips-0.csv'),
        new File([uberEats(['a', 'b', 'c'].map(order))], 'eats_order_details-0.csv'),
      ],
    },
  })
  await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })
  const logged = errors.mock.calls.flat().join(' ')
  errors.mockRestore()
  expect(screen.getAllByRole('heading', { name: 'Busiest day' })).toHaveLength(2)
  expect(logged).not.toMatch(/same key/)
})

test('the video studio offers a size but no template to pick', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(await screen.findByRole('combobox', { name: 'Size' })).toBeTruthy()
  expect(screen.queryByRole('combobox', { name: /template/i })).toBeNull()
})

test('export waits for the fonts that cover its text before it starts', async () => {
  const { release: fontsLoaded, asked } = holdFonts()
  try {
    render(<App holds={holds()} stage={stage()} />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    const exportButton = await screen.findByRole('button', { name: 'Export MP4' })
    const before = asked.length
    fireEvent.click(exportButton)
    asksForDrawnText(asked.slice(before))
    expect(screen.getByRole('button', { name: 'Download cards' })).toHaveProperty('disabled', true)
    // jsdom has no VideoEncoder, so a started export fails at once with a readable error.
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('alert')).toBeNull()
    fontsLoaded()
    expect((await screen.findByRole('alert')).textContent).toMatch(/can't make video files/)
  } finally {
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('Download cards pauses the preview, keeps the studio controls disabled until it ends, and reports a failure', async () => {
  let fontsLoaded = () => {}
  const pending = new Promise<void>((resolve) => (fontsLoaded = resolve))
  Object.defineProperty(document, 'fonts', { value: { load: () => pending }, configurable: true })
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  try {
    render(<App holds={holds()} stage={stage()} />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
      target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    const download = await screen.findByRole('button', { name: 'Download cards' })
    const play = screen.getByRole('button', { name: 'Play' })
    fireEvent.click(play)
    expect(play.textContent).toBe('Pause')
    const controls = [
      download,
      screen.getByRole('button', { name: 'Export MP4' }),
      play,
      screen.getByRole('combobox', { name: 'Size' }),
      screen.getByLabelText('Choose audio'),
    ]
    fireEvent.click(download)
    expect(controls.map((c) => c.hasAttribute('disabled'))).toEqual(controls.map(() => true))
    expect(download.textContent).toBe('Making cards…')
    // The preview stops, since its Pause button is disabled until the cards are done.
    expect(play.textContent).toBe('Play')
    fontsLoaded()
    // jsdom can't draw, so the download ends in an error, and the controls come back.
    expect((await screen.findByRole('alert')).textContent).toMatch(/^Saving the cards failed: /)
    expect(controls.map((c) => c.hasAttribute('disabled'))).toEqual(controls.map(() => false))
    expect(download.textContent).toBe('Download cards')
    // A failed save is not counted.
    expect(sent.mock.calls).toEqual([['drop']])
  } finally {
    Reflect.deleteProperty(document, 'fonts')
  }
})

/** The opacity from which text counts as drawn for a viewer. */
const visibleAlpha = 0.85

/** jsdom has no 2D canvas: stand in contexts that record the text drawn on each canvas. */
function stubCanvas() {
  const drawn = new Map<HTMLCanvasElement, string[]>()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const texts = drawn.get(this) ?? []
    drawn.set(this, texts)
    let alpha = 1
    const stub: Record<string, unknown> = {
      fillText: (text: string) => alpha >= visibleAlpha && texts.push(text),
      measureText: (text: string) => ({ width: text.length * 10 }),
    }
    return new Proxy(stub, {
      get: (t, k: string) => t[k] ?? (() => {}),
      set: (_, k: string, v: unknown) => {
        if (k === 'globalAlpha') alpha = Number(v)
        return true
      },
    }) as never
  })
  return drawn
}

function holdFonts() {
  let release = () => {}
  const pending = new Promise<void>((resolve) => (release = resolve))
  const asked: string[] = []
  const load = (_font: string, text = '') => {
    asked.push(text)
    return pending
  }
  Object.defineProperty(document, 'fonts', { value: { load }, configurable: true })
  return { release, asked }
}

const accentedCsv = `${netflixCsv}Sam,2026-03-04 20:00:00,00:30:00,,Łódź Nights: Season 1: One,,iPhone,00:30:00,00:30:00,US (United States)\n`
const asksForDrawnText = (asked: string[]) => {
  expect(asked.length).toBeGreaterThanOrEqual(3)
  for (const text of asked) expect(text).toContain('Ł')
}

test('the preview waits for the fonts that cover its text before it draws', async () => {
  const drawn = stubCanvas()
  const { release, asked } = holdFonts()
  try {
    render(<App holds={holds()} stage={stage()} />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('combobox', { name: 'Size' })
    await new Promise((r) => setTimeout(r, 20))
    expect(drawn.size).toBe(0)
    const notWarmUp = asked.filter((text) => text.trim())
    asksForDrawnText(notWarmUp)
    release()
    await waitFor(() =>
      expect([...drawn.values()][0]).toEqual(expect.arrayContaining(['Your 2026', 'Netflix'])),
    )
  } finally {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('Download cards waits for the fonts, then saves every scene as a settled PNG at the chosen size in one zip', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  const drawn = stubCanvas()
  // Each stand-in PNG's bytes are an id that leads back to what was drawn for it.
  const drawnFor = new Map<string, { size: number[]; texts: string[] }>()
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
  ) {
    const id = `card ${drawnFor.size}`
    drawnFor.set(id, { size: [this.width, this.height], texts: drawn.get(this)?.splice(0) ?? [] })
    done(new Blob([id], { type: 'image/png' }))
  })
  const saved: { name: string; blob: Blob }[] = []
  const blobs: Blob[] = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const blob = blobs.at(-1)
    if (blob) saved.push({ name: this.download, blob })
  })
  URL.createObjectURL = (blob: Blob) => {
    blobs.push(blob)
    return 'blob:cards'
  }
  URL.revokeObjectURL = () => {}
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  const { release, asked } = holdFonts()
  try {
    render(<App holds={holds()} stage={stage()} />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    const netflix = await sectionNamed('Netflix 2026')
    fireEvent.change(await screen.findByRole('combobox', { name: 'Size' }), {
      target: { value: '16:9 (YouTube)' },
    })
    const before = asked.length
    fireEvent.click(screen.getByRole('button', { name: 'Download cards' }))
    asksForDrawnText(asked.slice(before))
    await new Promise((r) => setTimeout(r, 20))
    expect(saved).toEqual([])
    release()
    await waitFor(() =>
      expect(saved.map((s) => s.name)).toEqual(['netflix-2026-wrapped-cards.zip']),
    )
    expect(screen.queryByRole('button', { name: 'Save image' })).toBeNull()
    expect(sent.mock.calls).toEqual([['drop'], ['save']])

    const zip = saved[0]?.blob
    assert(zip)
    const entries = Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer())))
    expect(entries.map(([name]) => name)).toEqual([
      '01-intro.png',
      '02-hours-watched.png',
      '03-top-shows.png',
      '04-late-night-sessions.png',
      '05-favorite-device.png',
      '06-share.png',
    ])
    const cards = entries.map(([, bytes]) => {
      const png = drawnFor.get(strFromU8(bytes))
      assert(png)
      return png
    })
    for (const card of cards) expect(card.size).toEqual([1920, 1080])
    const stats = within(netflix)
      .getAllByRole('article')
      .map((a) => [
        String(within(a).getByRole('heading').textContent).toUpperCase(),
        String(a.querySelector('.value')?.textContent),
      ])
    expect(cards.map((c) => c.texts)).toEqual([
      expect.arrayContaining(['Your 2026', 'Netflix']),
      ...stats.map((texts) => expect.arrayContaining(texts)),
      expect.arrayContaining(['Netflix 2026', 'openwrapped.com']),
    ])
  } finally {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})

const githubUser = (login: string) => ({
  total_count: 1,
  incomplete_results: false,
  items: [{ login, id: 583231, type: 'User' }],
})
const githubCommits = (n: number, repo = 'octocat/Hello-World') => ({
  total_count: n,
  incomplete_results: false,
  items: Array.from({ length: n }, (_, i) => ({
    commit: { author: { date: `2026-04-0${i + 1}T12:00:00.000-07:00` } },
    repository: { full_name: repo },
  })),
})
const githubCount = (n: number) => ({ total_count: n, incomplete_results: false, items: [] })

function stubGithub({
  userStatus = 200,
  searchStatus = 200,
  offline = false,
  hang = false,
  commits = 3,
  pulls = 4,
  issues = 1,
  repo = 'octocat/Hello-World',
  retryAfter = '',
  login = 'octocat',
} = {}) {
  const urls: string[] = []
  const fetch = vi.fn(async (url: string) => {
    urls.push(url)
    if (offline) throw new TypeError('Failed to fetch')
    if (hang) return new Promise<Response>(() => {})
    if (url.includes('/search/users'))
      return new Response(JSON.stringify(userStatus === 200 ? githubUser(login) : {}), {
        status: userStatus,
      })
    if (searchStatus !== 200)
      return new Response('{}', {
        status: searchStatus,
        headers: retryAfter ? { 'retry-after': retryAfter } : {},
      })
    if (url.includes('search/commits'))
      return new Response(JSON.stringify(githubCommits(commits, repo)))
    return new Response(JSON.stringify(githubCount(url.includes('type:pr') ? pulls : issues)))
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, urls }
}

const lookUp = (handle: string, field = 'GitHub handle') => {
  fireEvent.change(screen.getByLabelText(field), {
    target: { value: handle },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Look up' }))
}

const showcaseSample = () => {
  const form = screen.getByRole('group', { name: 'Pick a service' }).closest('form')
  assert(form)
  return within(form).getByRole('button', { name: 'See a sample wrap' })
}

const sectionNamed = async (name: string) => {
  const section = (await screen.findByRole('heading', { level: 2, name })).closest('section')
  assert(section)
  return section
}

test('looking up a GitHub handle shows a GitHub wrap', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('@octocat')
  const github = await sectionNamed('GitHub 2026')
  expect(
    within(github)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(['Commits', 'Pull requests', 'Top repos', 'Late-night commits', 'Longest streak'])
  expect(await within(github).findByRole('button', { name: 'Export MP4' })).toBeTruthy()
})

test('an invalid handle says why under the field and asks GitHub nothing', () => {
  const { fetch } = stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octo--cat')
  const field = screen.getByLabelText('GitHub handle')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  const message = field.getAttribute('aria-describedby')
  assert(message)
  expect(document.getElementById(message)?.textContent).toMatch(
    /letters, digits and hyphens. It can't start or end with a hyphen, or have two hyphens in a row/,
  )
  expect(fetch).not.toHaveBeenCalled()
})

test('the lookup button says it is looking while GitHub answers', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  expect(screen.getByRole('button', { name: 'Looking…' })).toBeTruthy()
  await sectionNamed('GitHub 2026')
  expect(screen.getByRole('button', { name: 'Look up' })).toBeTruthy()
})

test('a lookup in progress is announced, and the announcement ends with it', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('')
  lookUp('octocat')
  expect(status.textContent).toBe('Looking up this GitHub user.')
  expect(status.closest('form')?.getAttribute('aria-busy')).toBe('true')
  await sectionNamed('GitHub 2026')
  expect(status.textContent).toBe('')
})

test('a lookup shows how many pages it has read while it runs, and screen readers hear only its start', async () => {
  const { fetch: answer } = stubGithub()
  const held: (() => void)[] = []
  vi.stubGlobal(
    'fetch',
    (url: string) => new Promise((resolve) => held.push(() => resolve(answer(url)))),
  )
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const status = screen.getByRole('status')
  const line = status.parentElement
  expect(line?.textContent).toBe('Looking up this GitHub user.')
  const answerOne = async () => {
    await waitFor(() => expect(held.length).toBeGreaterThan(0))
    await act(async () => held.shift()?.())
  }
  await answerOne()
  await waitFor(() =>
    expect(line?.textContent).toBe('Looking up this GitHub user. 1 page of results read so far.'),
  )
  await answerOne()
  await waitFor(() =>
    expect(line?.textContent).toBe('Looking up this GitHub user. 2 pages of results read so far.'),
  )
  expect(status.textContent).toBe('Looking up this GitHub user.')
  await act(async () => {
    for (const release of held.splice(0)) release()
  })
  await sectionNamed('GitHub 2026')
  expect(line?.textContent).toBe('')
})

test('a GitLab lookup shows its page count rising while it runs, then clears it', async () => {
  const { fetch: answer } = stubGitlab()
  const held: (() => void)[] = []
  vi.stubGlobal(
    'fetch',
    (url: string) => new Promise((resolve) => held.push(() => resolve(answer(url)))),
  )
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  const line = screen.getByRole('status').parentElement
  const answerOne = async () => {
    await waitFor(() => expect(held.length).toBeGreaterThan(0))
    await act(async () => held.shift()?.())
  }
  for (const read of ['1 page', '2 pages', '3 pages']) {
    await answerOne()
    await waitFor(() =>
      expect(line?.textContent).toBe(
        `Looking up this GitLab user. ${read} of results read so far.`,
      ),
    )
  }
  vi.stubGlobal('fetch', answer)
  await act(async () => {
    for (const release of held.splice(0)) release()
  })
  await sectionNamed('GitLab 2026')
  expect(line?.textContent).toBe('')
})

test("each lookup counts its pages from zero, not from the last lookup's total", async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  const { fetch: answer } = stubGithub({ login: 'octocat2' })
  const held: (() => void)[] = []
  vi.stubGlobal(
    'fetch',
    (url: string) => new Promise((resolve) => held.push(() => resolve(answer(url)))),
  )
  const line = screen.getAllByRole('status')[0]?.parentElement
  lookUp('octocat2')
  expect(line?.textContent).toBe('Looking up this GitHub user.')
  await waitFor(() => expect(held.length).toBeGreaterThan(0))
  await act(async () => held.shift()?.())
  await waitFor(() =>
    expect(line?.textContent).toBe('Looking up this GitHub user. 1 page of results read so far.'),
  )
  vi.stubGlobal('fetch', answer)
  await act(async () => {
    for (const release of held.splice(0)) release()
  })
})

test("each wrap's Copy link copies its own lookup's address, not the latest one", async () => {
  const writeText = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  try {
    stubGithub()
    render(<App holds={holds()} stage={stage()} />)
    lookUp('octocat')
    const github = await sectionNamed('GitHub 2026')
    stubGitlab()
    pickGitlab()
    lookUp('stanhu', 'GitLab username')
    await sectionNamed('GitLab 2026')
    expect(location.search).toBe('?gitlab=stanhu')
    fireEvent.click(await within(github).findByRole('button', { name: 'Copy link' }))
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/?github=octocat`),
    )
  } finally {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  }
})

test('a lookup error shows in the form, under the field it is about', async () => {
  stubGithub({ userStatus: 422 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe('No GitHub user named octocat. Check the spelling.')
  expect(alert.closest('form')).toBeTruthy()
  const described = screen.getByLabelText('GitHub handle').getAttribute('aria-describedby')
  assert(described)
  expect(document.getElementById(described)?.textContent).toBe(
    'No GitHub user named octocat. Check the spelling.',
  )
})

test('a lookup error is scrolled into view, since the form can sit at the fold', async () => {
  stubGithub({ userStatus: 422 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const alert = await screen.findByRole('alert')
  // The scroll runs in an effect after the alert renders; under load it can land a tick later.
  await waitFor(() => expect(scrolledTo.some((line) => line.contains(alert))).toBe(true))
})

test('a failed lookup after a good one keeps the earlier GitHub wrap and shows the error', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByText('octocat/Hello-World')
  stubGithub({ userStatus: 422 })
  lookUp('nobody-here')
  expect((await screen.findByRole('alert')).textContent).toBe(
    'No GitHub user named nobody-here. Check the spelling.',
  )
  expect(screen.getByText('octocat/Hello-World')).toBeTruthy()
})

test('typing after a lookup error hides it until the next submit', async () => {
  stubGithub({ userStatus: 422 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  fireEvent.change(screen.getByLabelText('GitHub handle'), {
    target: { value: 'octocat2' },
  })
  expect(screen.queryByRole('alert')).toBeNull()
})

test('typing while a lookup runs still shows the error it ends with', async () => {
  let answer = (_: Response) => {}
  const fetch = vi.fn(() => new Promise<Response>((r) => (answer = r)))
  vi.stubGlobal('fetch', fetch)
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  fireEvent.change(screen.getByLabelText('GitHub handle'), {
    target: { value: 'octocat2' },
  })
  await waitFor(() => expect(fetch).toHaveBeenCalled())
  answer(new Response('{}', { status: 422 }))
  expect((await screen.findByRole('alert')).textContent).toBe(
    'No GitHub user named octocat. Check the spelling.',
  )
})

test('a file error shows directly below the drop zone', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File(['hello'], 'notes.txt')] },
  })
  const alert = await screen.findByRole('alert')
  expect(getDropZone().nextElementSibling).toBe(alert)
  expect(alert.closest('form')).toBeNull()
})

test('an empty submit asks for a handle instead of quoting the rules', () => {
  render(<App holds={holds()} stage={stage()} />)
  lookUp('  ')
  expect(screen.getByRole('alert').textContent).toBe('Type your GitHub handle.')
})

test('typing after a refused handle clears the error until the next submit', () => {
  render(<App holds={holds()} stage={stage()} />)
  lookUp('-bad')
  const field = screen.getByLabelText('GitHub handle')
  fireEvent.change(field, { target: { value: '-bad-' } })
  expect(field.getAttribute('aria-invalid')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test.each([
  ['an unknown user', { userStatus: 422 }, 'No GitHub user named octocat. Check the spelling.'],
  [
    'a rate limit',
    { searchStatus: 403 },
    "GitHub's lookup limit is used up. Trying again by itself in 60 seconds.",
  ],
  [
    'a network failure',
    { offline: true },
    "Couldn't reach GitHub. Check your connection and try again.",
  ],
])('%s is reported as an alert and the dropped-file wraps stay', async (_, failure, message) => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await sectionNamed('Netflix 2026')
  stubGithub(failure)
  lookUp('octocat')
  expect((await screen.findByRole('alert')).textContent).toBe(message)
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('a rate-limited lookup counts down under the field, then runs again by itself', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '3' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const alert = await screen.findByRole('alert')
  const said = "GitHub's lookup limit is used up. Trying again by itself in 3 seconds."
  const shown = () => alert.parentElement?.querySelector('[aria-hidden="true"]')?.textContent
  expect(alert.textContent).toBe(said)
  expect(shown()).toBe(' Trying again in 3 seconds.')
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(shown()).toBe(' Trying again in 2 seconds.')
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(shown()).toBe(' Trying again in 1 second.')
  expect(alert.textContent).toBe(said)
  const { urls } = stubGithub()
  await act(() => vi.advanceTimersByTimeAsync(1000))
  await sectionNamed('GitHub 2026')
  expect(urls.filter((u) => u.includes('/search/users'))).toHaveLength(1)
  expect(screen.queryByRole('alert')).toBeNull()
})

test('after two tries by itself in a row, a rate-limited lookup stops and asks to try later', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  const { fetch } = stubGithub({ searchStatus: 403, retryAfter: '1' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  await act(() => vi.advanceTimersByTimeAsync(1000))
  await act(() => vi.advanceTimersByTimeAsync(1000))
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe(
      "GitHub's lookup limit is used up. Try again later.",
    ),
  )
  const tries = fetch.mock.calls.length
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(fetch).toHaveBeenCalledTimes(tries)
  expect(fetch.mock.calls.filter(([url]) => url.includes('/search/users'))).toHaveLength(3)
  expect(screen.queryByText(/Trying again/)).toBeNull()
})

test.each([
  ['typing another handle', () => lookUpField('GitHub handle', 'someone')],
  [
    'picking another source',
    () => fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'GitLab' })),
  ],
])('%s stops the countdown, and nothing runs again', async (_, change) => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '2' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  change()
  const { fetch } = stubGithub()
  await act(() => vi.advanceTimersByTimeAsync(3000))
  expect(fetch).not.toHaveBeenCalled()
  expect(screen.queryByText(/Trying again/)).toBeNull()
})

test('leaving the page during the countdown stops it, and nothing runs again', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '2' })
  const errors = vi.spyOn(console, 'error')
  const { unmount } = render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  unmount()
  const { fetch } = stubGithub()
  await act(() => vi.advanceTimersByTimeAsync(3000))
  expect(fetch).not.toHaveBeenCalled()
  expect(errors).not.toHaveBeenCalled()
})

test('submitting again during the countdown looks up at once, and the countdown ends', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '5' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  const { urls } = stubGithub()
  // A submit with no edit, so the submit itself has to end the countdown.
  fireEvent.click(screen.getByRole('button', { name: 'Look up' }))
  await sectionNamed('GitHub 2026')
  // Emptied, so a stale rerun would ask GitHub again instead of reading the cache.
  forgetGithubLookups()
  await act(() => vi.advanceTimersByTimeAsync(6000))
  expect(urls.filter((u) => u.includes('/search/users'))).toHaveLength(1)
})

const lookUpField = (field: string, value: string) =>
  fireEvent.change(screen.getByLabelText(field), { target: { value } })

test("a countdown stopped by a new lookup never shows under that lookup's own error", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '3' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  stubGithub({ userStatus: 422 })
  lookUp('nobody-here')
  await waitFor(() => expect(screen.getByRole('alert').textContent).not.toMatch(/limit/))
  await act(() => vi.advanceTimersByTimeAsync(1000))
  expect(screen.queryByText(/Trying again/)).toBeNull()
  expect(screen.getByRole('alert').textContent).not.toMatch(/Trying again/)
})

test('typing in the last second of a countdown still stops the rerun', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  stubGithub({ searchStatus: 403, retryAfter: '1' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  lookUpField('GitHub handle', 'someone')
  const { fetch } = stubGithub()
  await act(() => vi.advanceTimersByTimeAsync(2000))
  expect(fetch).not.toHaveBeenCalled()
})

test('a lookup that works clears the alert an earlier one left', async () => {
  stubGithub({ userStatus: 422 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  stubGithub()
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  expect(screen.queryByRole('alert')).toBeNull()
})

test('submitting again while a lookup runs starts no second lookup', async () => {
  const { urls } = stubGithub({ hang: true })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const busy = screen.getByRole('button', { name: 'Looking…' })
  fireEvent.click(busy)
  const form = busy.closest('form')
  assert(form)
  fireEvent.submit(form)
  await new Promise((r) => setTimeout(r, 20))
  expect(urls.filter((u) => u.includes('/search/users'))).toHaveLength(1)
})

test('a handle with no public activity in the year shows an empty GitHub wrap and no video', async () => {
  stubGithub({ commits: 0, pulls: 0, issues: 0 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  const github = await sectionNamed('GitHub 2026')
  expect(within(github).getByText('No activity found for 2026.')).toBeTruthy()
  await new Promise((r) => setTimeout(r, 20))
  expect(within(github).queryByLabelText(/video preview/)).toBeNull()
  expect(within(github).queryByText(/video studio/)).toBeNull()
})

test('a file dropped after a lookup keeps the GitHub wrap', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await sectionNamed('Netflix 2026')
  expect(screen.getByRole('heading', { level: 2, name: 'GitHub 2026' })).toBeTruthy()
})

test('a second lookup replaces the first GitHub wrap', async () => {
  stubGithub({ repo: 'octocat/first' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByText('octocat/first')
  stubGithub({ login: 'octocat2', repo: 'octocat2/second' })
  lookUp('octocat2')
  await screen.findByText('octocat2/second')
  expect(screen.queryByText('octocat/first')).toBeNull()
  expect(screen.getAllByRole('heading', { level: 2, name: 'GitHub 2026' })).toHaveLength(1)
})

test("a handle's wrap offers Copy link with its own address, and a file's wrap does not", async () => {
  const writeText = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  try {
    stubGithub()
    render(<App holds={holds()} stage={stage()} />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
      target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
    })
    const netflix = await sectionNamed('Netflix 2026')
    await within(netflix).findByRole('button', { name: 'Export MP4' })
    expect(within(netflix).queryByRole('button', { name: 'Copy link' })).toBeNull()
    lookUp('octocat')
    const github = await sectionNamed('GitHub 2026')
    fireEvent.click(await within(github).findByRole('button', { name: 'Copy link' }))
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/?github=octocat`),
    )
  } finally {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  }
})

test('a repeat lookup of the same GitHub handle asks GitHub nothing', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  const status = screen.getByRole('status')
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  const { fetch } = stubGithub()
  lookUp('OctoCat')
  await waitFor(() => expect(location.search).toBe('?github=OctoCat'))
  expect(status.textContent).toBe('')
  expect(screen.getByText('octocat/Hello-World')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})

test('a lookup sends the handle only to GitHub, stores nothing and leaves the title alone', async () => {
  const { urls } = stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  const title = document.title
  const stored = [localStorage.length, sessionStorage.length]
  const entries = history.length
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  expect([localStorage.length, sessionStorage.length]).toEqual(stored)
  expect(urls.every((u) => u.startsWith('https://api.github.com/'))).toBe(true)
  expect(document.title).toBe(title)
  expect(history.length).toBe(entries)
})

test('a lookup that works puts its source and handle in the address, and a failed one leaves it', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('https://github.com/octocat')
  await sectionNamed('GitHub 2026')
  expect(location.pathname + location.search).toBe('/?github=octocat')
  stubGithub({ userStatus: 422 })
  lookUp('nobody-here')
  await screen.findByRole('alert')
  expect(location.search).toBe('?github=octocat')
})

test('the address keeps only the latest lookup', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  stubGitlab()
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  await sectionNamed('GitLab 2026')
  expect(location.search).toBe('?gitlab=stanhu')
})

test.each([
  ['GitHub', '/?github=octocat', 'GitHub handle', 'octocat', 'GitHub 2026', () => stubGithub()],
  ['GitLab', '/?gitlab=stanhu', 'GitLab username', 'stanhu', 'GitLab 2026', () => stubGitlab()],
  [
    'Hacker News',
    '/?hackernews=tptacek',
    'Hacker News username',
    'tptacek',
    'Hacker News 2026',
    () => stubHackerNews(),
  ],
  [
    'Bluesky',
    '/?bluesky=bsky.app',
    'Bluesky handle',
    'bsky.app',
    'Bluesky 2026',
    () => stubBluesky(),
  ],
])(
  'opening a %s link picks that source, fills the field and looks it up',
  async (source, address, field, handle, heading, stub) => {
    history.replaceState(null, '', address)
    stub()
    render(<App holds={holds()} stage={stage()} />)
    await sectionNamed(heading)
    expect(
      within(handleSourcesGroup()).getByRole<HTMLInputElement>('radio', { name: source }).checked,
    ).toBe(true)
    expect(screen.getByLabelText<HTMLInputElement>(field).value).toBe(handle)
  },
)

test('opening a link that holds a pasted profile link looks up its handle and tidies the address', async () => {
  history.replaceState(null, '', `/?github=${encodeURIComponent('https://github.com/octocat')}`)
  const { urls } = stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  await sectionNamed('GitHub 2026')
  expect(urls[0]).toContain('/search/users?q=user:octocat&')
  expect(location.search).toBe('?github=octocat')
})

test('opening a link with an empty handle shows no error and asks nothing', () => {
  history.replaceState(null, '', '/?github=')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<App holds={holds()} stage={stage()} />)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByLabelText('GitHub handle').getAttribute('aria-invalid')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

test('opening a link with a handle that breaks the rules fills the field, shows the rules and asks nothing', async () => {
  history.replaceState(null, '', '/?hackernews=no%20way')
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<App holds={holds()} stage={stage()} />)
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(
    'A Hacker News username is 2 to 15 letters, digits, hyphens and underscores.',
  )
  expect(screen.getByLabelText<HTMLInputElement>('Hacker News username').value).toBe('no way')
  expect(fetch).not.toHaveBeenCalled()
})

test('the page has no axe violations with a handle error and after a lookup', async () => {
  stubGithub()
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  lookUp('-')
  expect(await violations()).toEqual([])
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  expect(await violations()).toEqual([])
})

test('the sentence under the headline says what you get, and from which sources', () => {
  render(<App holds={holds()} stage={stage()} />)
  expect(screen.getByRole('heading', { level: 1 }).nextElementSibling?.textContent).toBe(
    'Turn your Netflix, Uber, DoorDash, or Eventbrite history into a short video and cards to share. A public GitHub, GitLab, Hacker News, or Bluesky profile works too.',
  )
})

test.each([
  [
    'on',
    '00000000-0000-4000-8000-000000000000',
    'It all runs in this tab. Your files never leave your browser. A lookup sends your handle to the site you pick. It also sends the year, except to Bluesky, and for GitLab your account number. For Hacker News, that site is HN Search, which Algolia runs. The page counter learns only that a lookup happened, never the handle. See what leaves this tab.',
  ],
  [
    'off',
    '',
    'It all runs in this tab. Your files never leave your browser. A lookup sends your handle to the site you pick. It also sends the year, except to Bluesky, and for GitLab your account number. For Hacker News, that site is HN Search, which Algolia runs. See what leaves this tab.',
  ],
])(
  'with counting %s, the line after the handle form says what a lookup sends and where, and links the full table',
  (_, id, said) => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', id)
    render(<App holds={holds()} stage={stage()} />)
    const line = screen.getByRole('textbox').closest('form')?.nextElementSibling?.textContent
    expect(line).toBe(said)
    const link = screen.getByRole('link', { name: 'See what leaves this tab' })
    const target = document.querySelector(link.getAttribute('href') ?? '')
    expect(target?.querySelector('table')).toBeTruthy()
  },
)

test('the hero points owners of an export to the drop zone further down', () => {
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  const link = within(hero).getByRole('link', { name: 'Drop it in below' })
  const target = document.querySelector(link.getAttribute('href') ?? '')
  assert(target)
  expect(target.contains(getDropZone())).toBe(true)
  expect(link.parentElement?.textContent).toBe(
    'Have a Netflix, Uber, DoorDash, or Eventbrite export? Drop it in below.',
  )
})

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

function stubGitlab({ users = gitlabUser as unknown, status = 200, hang = false } = {}) {
  const urls: string[] = []
  const fetch = vi.fn(async (url: string) => {
    urls.push(url)
    if (hang) return new Promise<Response>(() => {})
    const { pathname, searchParams } = new URL(url)
    if (status !== 200) return json({ message: 'x' }, status)
    if (pathname === '/api/v4/users') return json(users)
    if (pathname.endsWith('/contributed_projects')) return json(gitlabProjects)
    if (searchParams.get('action') === 'pushed')
      return json([
        gitlabPush('2026-04-01T09:00:00.000Z', 278964, 2),
        gitlabPush('2026-04-02T09:00:00.000Z', 2009901, 1),
      ])
    return json([gitlabOpened('MergeRequest', '2026-04-03T09:00:00.000Z')])
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, urls }
}

const handleSourcesGroup = () => screen.getByRole('group', { name: 'Or try it with your handle' })
const pickGitlab = () =>
  fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'GitLab' }))

test('the handle form offers GitHub, GitLab, Hacker News and Bluesky as radios in one group, GitHub first and picked', () => {
  render(<App holds={holds()} stage={stage()} />)
  const group = screen.getByRole('group', { name: 'Or try it with your handle' })
  const radios = within(group).getAllByRole('radio')
  expect(radios.map((r) => [r.getAttribute('value'), (r as HTMLInputElement).checked])).toEqual([
    ['GitHub', true],
    ['GitLab', false],
    ['Hacker News', false],
    ['Bluesky', false],
  ])
  // Arrow keys move between native radios only when they share a name.
  expect(new Set(radios.map((r) => r.getAttribute('name')))).toEqual(new Set(['source']))
  expect(within(group).getByLabelText('GitHub handle').getAttribute('placeholder')).toBe('octocat')
  expect(within(group).getByRole('button', { name: 'Look up' })).toBeTruthy()
})

test('picking GitLab names the field for a GitLab username and changes its placeholder', () => {
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  expect(
    within(handleSourcesGroup()).getByRole<HTMLInputElement>('radio', { name: 'GitLab' }).checked,
  ).toBe(true)
  expect(screen.getByLabelText('GitLab username').getAttribute('placeholder')).toBe('tanuki')
  expect(screen.queryByLabelText('GitHub handle')).toBeNull()
})

test('looking up a GitLab username shows a GitLab wrap and asks only gitlab.com', async () => {
  const { urls } = stubGitlab()
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('@stanhu', 'GitLab username')
  const gitlab = await sectionNamed('GitLab 2026')
  expect(
    within(gitlab)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    'Commits pushed',
    'Merge requests',
    'Top projects',
    'Busiest month',
    'Late-night pushes',
  ])
  expect(urls.every((u) => u.startsWith('https://gitlab.com/api/v4/users'))).toBe(true)
})

test('a GitHub lookup then a GitLab lookup shows both wraps', async () => {
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  stubGitlab()
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  await sectionNamed('GitLab 2026')
  expect(screen.getByRole('heading', { level: 2, name: 'GitHub 2026' })).toBeTruthy()
})

test('a repeat GitHub lookup after a GitLab one keeps each wrap in the place it first took', async () => {
  stubGithub({ repo: 'octocat/first' })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByText('octocat/first')
  stubGitlab()
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  await sectionNamed('GitLab 2026')
  stubGithub({ login: 'octocat2', repo: 'octocat2/second' })
  fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'GitHub' }))
  lookUp('octocat2')
  await screen.findByText('octocat2/second')
  expect(
    screen
      .getAllByRole('heading', { level: 2, name: /^Git(Hub|Lab) 2026$/ })
      .map((h) => h.textContent),
  ).toEqual(['GitHub 2026', 'GitLab 2026'])
})

test('a refused GitLab username says why in GitLab terms and asks nothing', () => {
  const { fetch } = stubGitlab()
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('name.git', 'GitLab username')
  const field = screen.getByLabelText('GitLab username')
  expect(field.getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByRole('alert').textContent).toBe(
    "A GitLab username has up to 255 letters, digits, underscores, hyphens and dots. It can't start with a hyphen, or end with a dot, .git or .atom.",
  )
  lookUp('  ', 'GitLab username')
  expect(screen.getByRole('alert').textContent).toBe('Type your GitLab username.')
  expect(fetch).not.toHaveBeenCalled()
})

test('a GitLab username GitHub would refuse is looked up on GitLab', async () => {
  const { urls } = stubGitlab({ users: [{ id: 64248, username: 'jane.doe_' }] })
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('jane.doe_', 'GitLab username')
  await sectionNamed('GitLab 2026')
  expect(urls[0]).toBe('https://gitlab.com/api/v4/users?username=jane.doe_')
})

test('switching source clears the shown error and keeps what was typed', async () => {
  stubGithub({ userStatus: 422 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await screen.findByRole('alert')
  pickGitlab()
  expect(screen.queryByRole('alert')).toBeNull()
  const field = screen.getByLabelText<HTMLInputElement>('GitLab username')
  expect(field.value).toBe('octocat')
  expect(field.getAttribute('aria-invalid')).toBeNull()
})

test('a GitLab lookup in progress is announced by name, and the source stays put until it ends', async () => {
  const { urls } = stubGitlab({ hang: true })
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  expect(screen.getByRole('status').textContent).toBe('Looking up this GitLab user.')
  const github = within(handleSourcesGroup()).getByRole<HTMLInputElement>('radio', {
    name: 'GitHub',
  })
  expect(github.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(github)
  expect(github.checked).toBe(false)
  expect(screen.getByLabelText('GitLab username')).toBeTruthy()
  // Ends with the lookup parked in this test's stub, not sending into a later test's.
  await waitFor(() => expect(urls.length).toBeGreaterThan(0))
})

test.each([
  ['an unknown user', { users: [] }, 'No GitLab user named stanhu. Check the spelling.'],
  [
    'a rate limit',
    { status: 429 },
    'GitLab limits lookups without a sign-in, and the limit is used up. Try again later.',
  ],
])('a GitLab lookup with %s shows the error in the form', async (_, failure, message) => {
  stubGitlab(failure)
  render(<App holds={holds()} stage={stage()} />)
  pickGitlab()
  lookUp('stanhu', 'GitLab username')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(message)
  expect(alert.closest('form')).toBeTruthy()
})

test('the page has no axe violations with GitLab picked, a GitLab error, and both wraps', async () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  pickGitlab()
  expect(await violations()).toEqual([])
  stubGitlab({ users: [] })
  lookUp('stanhu', 'GitLab username')
  await screen.findByRole('alert')
  expect(await violations()).toEqual([])
  stubGitlab()
  lookUp('stanhu', 'GitLab username')
  await sectionNamed('GitLab 2026')
  stubGithub()
  fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'GitHub' }))
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  expect(await violations()).toEqual([])
})

const day = (iso: string) => Date.parse(iso) / 1000

function stubHackerNews({ status = 200, everPosted = 10723, quiet = false, hang = false } = {}) {
  const urls: string[] = []
  const fetch = vi.fn(async (url: string) => {
    urls.push(url)
    if (hang) return new Promise<Response>(() => {})
    if (status !== 200) return json({ message: 'x' }, status)
    const tags = new URL(url).searchParams.get('tags') ?? ''
    if (tags.startsWith('author_')) return json(hnPage([], everPosted))
    if (quiet) return json(hnPage([]))
    return json(
      tags.startsWith('story,')
        ? hnPage([hnStory(day('2026-04-03T09:00:00Z'), 120, 'Show HN: A wrap for your year')])
        : hnPage([hnComment(day('2026-04-02T02:00:00Z')), hnComment(day('2026-04-01T09:00:00Z'))]),
    )
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, urls }
}

const pickHackerNews = () =>
  fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'Hacker News' }))

test('picking Hacker News names the field for a Hacker News username and changes its placeholder', () => {
  render(<App holds={holds()} stage={stage()} />)
  pickHackerNews()
  expect(
    within(handleSourcesGroup()).getByRole<HTMLInputElement>('radio', { name: 'Hacker News' })
      .checked,
  ).toBe(true)
  expect(screen.getByLabelText('Hacker News username').getAttribute('placeholder')).toBe('dang')
})

test('looking up a Hacker News username shows its wrap and asks only HN Search', async () => {
  const { urls } = stubHackerNews()
  render(<App holds={holds()} stage={stage()} />)
  pickHackerNews()
  lookUp('@tptacek', 'Hacker News username')
  const wrap = await sectionNamed('Hacker News 2026')
  expect(
    within(wrap)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    'Stories',
    'Points on your top story',
    'Comments',
    'Busiest month',
    'Late-night posts',
    'Longest streak',
  ])
  expect(urls).toHaveLength(2)
  expect(urls.every((u) => u.startsWith('https://hn.algolia.com/api/v1/search_by_date?'))).toBe(
    true,
  )
})

test('a refused Hacker News username says why in Hacker News terms and asks nothing', () => {
  const { fetch } = stubHackerNews()
  render(<App holds={holds()} stage={stage()} />)
  pickHackerNews()
  lookUp('p.g', 'Hacker News username')
  expect(screen.getByLabelText('Hacker News username').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByRole('alert').textContent).toBe(
    'A Hacker News username is 2 to 15 letters, digits, hyphens and underscores.',
  )
  lookUp('  ', 'Hacker News username')
  expect(screen.getByRole('alert').textContent).toBe('Type your Hacker News username.')
  expect(fetch).not.toHaveBeenCalled()
})

test('a Hacker News lookup in progress is announced by name', async () => {
  const { urls } = stubHackerNews({ hang: true })
  render(<App holds={holds()} stage={stage()} />)
  pickHackerNews()
  lookUp('tptacek', 'Hacker News username')
  expect(screen.getByRole('status').textContent).toBe('Looking up this Hacker News user.')
  await waitFor(() => expect(urls.length).toBeGreaterThan(0))
})

test.each([
  [
    'an unknown user',
    { quiet: true, everPosted: 0 },
    'No Hacker News user named tptacek. Usernames are case-sensitive, so check the capitals.',
  ],
  ['a quiet year', { quiet: true }, 'No Hacker News stories or comments by tptacek in 2026.'],
  [
    'a rate limit',
    { status: 429 },
    'Hacker News Search limits lookups, and the limit is used up. Try again later.',
  ],
])('a Hacker News lookup with %s shows the error in the form', async (_, failure, message) => {
  stubHackerNews(failure)
  render(<App holds={holds()} stage={stage()} />)
  pickHackerNews()
  lookUp('tptacek', 'Hacker News username')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(message)
  expect(alert.closest('form')).toBeTruthy()
})

test('the page has no axe violations with Hacker News picked, its error, and its wrap', async () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  pickHackerNews()
  expect(await violations()).toEqual([])
  stubHackerNews({ quiet: true, everPosted: 0 })
  lookUp('tptacek', 'Hacker News username')
  await screen.findByRole('alert')
  expect(await violations()).toEqual([])
  stubHackerNews()
  lookUp('tptacek', 'Hacker News username')
  await sectionNamed('Hacker News 2026')
  expect(await violations()).toEqual([])
})

function stubBluesky({ status = 200, body = undefined as unknown, hang = false } = {}) {
  const urls: string[] = []
  const fetch = vi.fn(async (url: string) => {
    urls.push(url)
    if (hang) return new Promise<Response>(() => {})
    if (body !== undefined) return json(body, status)
    return json(
      bskyPage([
        bskyRepost('2026-04-04T09:00:00.000Z'),
        bskyPost('2026-04-03T09:00:00.000Z', { text: 'v1.138 is live!', tags: ['bluesky'] }),
        bskyPost('2026-04-02T02:00:00.000Z', { reply: true, likeCount: 12, repostCount: 1 }),
        bskyPost('2026-04-01T09:00:00.000Z', { likeCount: 3, repostCount: 0 }),
        bskyPost('2025-12-01T09:00:00.000Z'),
      ]),
    )
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, urls }
}

const pickBluesky = () =>
  fireEvent.click(within(handleSourcesGroup()).getByRole('radio', { name: 'Bluesky' }))

test('picking Bluesky names the field for a Bluesky handle and changes its placeholder', () => {
  render(<App holds={holds()} stage={stage()} />)
  pickBluesky()
  expect(
    within(handleSourcesGroup()).getByRole<HTMLInputElement>('radio', { name: 'Bluesky' }).checked,
  ).toBe(true)
  expect(screen.getByLabelText('Bluesky handle').getAttribute('placeholder')).toBe(
    'name.bsky.social',
  )
})

test('looking up a Bluesky handle shows its wrap and asks only the Bluesky feed', async () => {
  const { urls } = stubBluesky()
  render(<App holds={holds()} stage={stage()} />)
  pickBluesky()
  lookUp('@Bsky.App', 'Bluesky handle')
  const wrap = await sectionNamed('Bluesky 2026')
  expect(
    within(wrap)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent),
  ).toEqual([
    'Posts',
    'Likes received',
    'Likes on your top post',
    'Top hashtags',
    'Busiest month',
    'Late-night posts',
    'Longest streak',
  ])
  expect(urls).toEqual([
    'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=bsky.app&filter=posts_with_replies&limit=100',
  ])
})

test('a refused Bluesky handle says why in Bluesky terms and asks nothing', () => {
  const { fetch } = stubBluesky()
  render(<App holds={holds()} stage={stage()} />)
  pickBluesky()
  lookUp('someone', 'Bluesky handle')
  expect(screen.getByLabelText('Bluesky handle').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByRole('alert').textContent).toBe(
    'A Bluesky handle is a full domain name, like name.bsky.social or a custom domain such as nick.dev.',
  )
  lookUp('  ', 'Bluesky handle')
  expect(screen.getByRole('alert').textContent).toBe('Type your Bluesky handle.')
  expect(fetch).not.toHaveBeenCalled()
})

test('a Bluesky lookup in progress is announced by name', async () => {
  const { urls } = stubBluesky({ hang: true })
  render(<App holds={holds()} stage={stage()} />)
  pickBluesky()
  lookUp('bsky.app', 'Bluesky handle')
  expect(screen.getByRole('status').textContent).toBe('Looking up this Bluesky user.')
  await waitFor(() => expect(urls.length).toBeGreaterThan(0))
})

test.each([
  [
    'an unknown handle',
    { status: 400, body: bskyNotFound },
    'No Bluesky account named bsky.app. Check the spelling.',
  ],
  ['a quiet year', { body: bskyPage([]) }, 'No Bluesky posts or replies by bsky.app in 2026.'],
  [
    'an account that opted out',
    { body: bskyPage([bskyPost('2026-04-01T09:00:00.000Z', { labels: [bskyOptOut] })]) },
    "bsky.app asked Bluesky to hide their posts from people who aren't signed in, so there's no wrap.",
  ],
  [
    'a rate limit',
    { status: 429, body: { error: 'RateLimitExceeded' } },
    'Bluesky limits lookups, and the limit is used up. Try again in a few minutes.',
  ],
])('a Bluesky lookup with %s shows the error in the form', async (_, failure, message) => {
  stubBluesky(failure)
  render(<App holds={holds()} stage={stage()} />)
  pickBluesky()
  lookUp('bsky.app', 'Bluesky handle')
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(message)
  expect(alert.closest('form')).toBeTruthy()
})

test('the page has no axe violations with Bluesky picked, its error, and its wrap', async () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  pickBluesky()
  expect(await violations()).toEqual([])
  lookUp('someone', 'Bluesky handle')
  expect(await violations()).toEqual([])
  stubBluesky({ status: 400, body: bskyNotFound })
  lookUp('bsky.app', 'Bluesky handle')
  await screen.findByText('No Bluesky account named bsky.app. Check the spelling.')
  expect(await violations()).toEqual([])
  stubBluesky()
  lookUp('bsky.app', 'Bluesky handle')
  await sectionNamed('Bluesky 2026')
  expect(await violations()).toEqual([])
})

const dropHousehold = () =>
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixHouseholdCsv], 'ViewingActivity.csv')] },
  })
const statTitles = (section: HTMLElement) =>
  within(section)
    .getAllByRole('article')
    .map((a) => within(a).getByRole('heading', { level: 3 }).textContent)

test('a shared Netflix account gets a profile picker that swaps the wrap and its video', async () => {
  render(<App holds={holds()} stage={stage()} />)
  dropHousehold()
  const netflix = await sectionNamed('Netflix 2026')
  const picker = within(netflix).getByRole('group', { name: 'Profile' })
  const options = within(picker).getAllByRole('radio')
  expect(options.map((o) => o.closest('label')?.textContent)).toEqual([
    'Everyone',
    'Zed',
    'Sam',
    'Unknown profile',
  ])
  expect(within(picker).getByRole('radio', { name: 'Everyone' })).toHaveProperty('checked', true)
  expect(statTitles(netflix)).toContain('Who watched most')
  await within(netflix).findByRole('img', { name: 'Netflix 2026 video preview' })

  fireEvent.click(within(picker).getByRole('radio', { name: 'Sam' }))
  const preview = await within(netflix).findByRole('img', {
    name: 'Netflix\u00a0· Sam 2026 video preview',
  })
  expect(statTitles(netflix)).toEqual([
    'Hours watched',
    'Top shows',
    'Late-night sessions',
    'Favorite device',
  ])
  expect(netflix.querySelector('.value')?.textContent).toBe('2')
  const description = document.getElementById(String(preview.getAttribute('aria-describedby')))
  expect(description?.querySelector('.value')?.textContent).toBe('2')

  fireEvent.click(within(picker).getByRole('radio', { name: 'Everyone' }))
  await within(netflix).findByRole('img', { name: 'Netflix 2026 video preview' })
  expect(statTitles(netflix)).toContain("Everyone's favorite")
  expect(netflix.querySelector('.value')?.textContent).toBe('7')
})

test('a Netflix file with one profile shows no profile picker', async () => {
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  const netflix = await sectionNamed('Netflix 2026')
  expect(within(netflix).queryByRole('group', { name: 'Profile' })).toBeNull()
})

test('dropping a new file sets the profile picker back to Everyone', async () => {
  render(<App holds={holds()} stage={stage()} />)
  dropHousehold()
  const netflix = await sectionNamed('Netflix 2026')
  fireEvent.click(within(netflix).getByRole('radio', { name: 'Zed' }))
  await within(netflix).findByRole('img', { name: 'Netflix\u00a0· Zed 2026 video preview' })
  dropHousehold()
  await within(netflix).findByRole('img', { name: 'Netflix 2026 video preview' })
  expect(within(netflix).getByRole('radio', { name: 'Everyone' })).toHaveProperty('checked', true)
})

test('the page has no axe violations with the profile picker, before and after picking', async () => {
  render(
    <Layout page="home">
      <App holds={holds()} stage={stage()} />
    </Layout>,
  )
  dropHousehold()
  const netflix = await sectionNamed('Netflix 2026')
  await within(netflix).findByRole('combobox', { name: 'Size' })
  expect(await violations()).toEqual([])
  fireEvent.click(within(netflix).getByRole('radio', { name: 'Unknown profile' }))
  await within(netflix).findByRole('img', {
    name: 'Netflix\u00a0· Unknown profile 2026 video preview',
  })
  expect(await violations()).toEqual([])
})

test("Download cards with a profile picked saves that profile's cards under its name", async () => {
  const drawn = stubCanvas()
  const drawnFor = new Map<string, string[]>()
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
  ) {
    const id = `card ${drawnFor.size}`
    drawnFor.set(id, drawn.get(this)?.splice(0) ?? [])
    done(new Blob([id], { type: 'image/png' }))
  })
  const saved: { name: string; blob: Blob }[] = []
  const blobs: Blob[] = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    const blob = blobs.at(-1)
    if (blob) saved.push({ name: this.download, blob })
  })
  URL.createObjectURL = (blob: Blob) => {
    blobs.push(blob)
    return 'blob:cards'
  }
  URL.revokeObjectURL = () => {}
  try {
    render(<App holds={holds()} stage={stage()} />)
    dropHousehold()
    const netflix = await sectionNamed('Netflix 2026')
    fireEvent.click(within(netflix).getByRole('radio', { name: 'Sam' }))
    await within(netflix).findByRole('img', { name: 'Netflix · Sam 2026 video preview' })
    fireEvent.click(within(netflix).getByRole('button', { name: 'Download cards' }))
    await waitFor(() =>
      expect(saved.map((s) => s.name)).toEqual(['netflix-sam-2026-wrapped-cards.zip']),
    )

    const zip = saved[0]?.blob
    assert(zip)
    const entries = Object.entries(unzipSync(new Uint8Array(await zip.arrayBuffer())))
    expect(entries.map(([name]) => name)).toEqual([
      '01-intro.png',
      '02-hours-watched.png',
      '03-top-shows.png',
      '04-late-night-sessions.png',
      '05-favorite-device.png',
      '06-share.png',
    ])
    const texts = entries.map(([, bytes]) => drawnFor.get(strFromU8(bytes))?.join(' ') ?? '')
    expect(texts[0]).toContain('Netflix · Sam')
    expect(texts.at(-1)).toContain('Netflix · Sam 2026')
  } finally {
    vi.restoreAllMocks()
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})

test('a profile name that looks like HTML shows as plain text', async () => {
  render(<App holds={holds()} stage={stage()} />)
  const csv = `${netflixCsv}<b>x</b>,2026-03-05 20:00:00,00:30:00,,Dark: Season 1: Secrets,,iPhone,00:30:00,00:30:00,US (United States)\n`
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([csv], 'ViewingActivity.csv')] },
  })
  const picker = within(await sectionNamed('Netflix 2026')).getByRole('group', { name: 'Profile' })
  expect(within(picker).getByRole('radio', { name: '<b>x</b>' })).toBeTruthy()
  expect(picker.querySelector('b')).toBeNull()
})

test('See a sample wrap plays the picked service from bundled data, with no file and no network call', async () => {
  const fetch = vi.fn(() => Promise.reject(new Error('unexpected network call')))
  vi.stubGlobal('fetch', fetch)
  render(<App holds={holds()} stage={stage()} />)
  const services = screen.getByRole('group', { name: 'Pick a service' })
  expect(
    within(services)
      .getAllByRole<HTMLInputElement>('radio')
      .map((r) => r.value)
      .sort(),
  ).toEqual([...sampleNames].sort())
  fireEvent.click(within(services).getByRole('radio', { name: 'Hacker News' }))
  fireEvent.click(showcaseSample())
  const section = await sectionNamed('Sample Hacker News 2026')
  expect(await within(section).findByRole('button', { name: 'Export MP4' })).toBeTruthy()
  expect(within(section).getAllByRole('article')[0]?.textContent).toMatch(/Stories.*42/)
  expect(fetch).not.toHaveBeenCalled()
})

test('a second sample replaces the first, and a sample sits beside your own wrap of the same service', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new Error('unexpected network call'))),
  )
  // React reports two sections with one key here, and may then drop or merge them.
  const errors = vi.spyOn(console, 'error')
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await sectionNamed('Netflix 2026')
  const services = screen.getByRole('group', { name: 'Pick a service' })
  const samples = () =>
    screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent ?? '')
      .filter((name) => name.startsWith('Sample '))

  fireEvent.click(within(services).getByRole('radio', { name: 'Netflix' }))
  fireEvent.click(showcaseSample())
  await sectionNamed('Sample Netflix 2026')
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()

  fireEvent.click(within(services).getByRole('radio', { name: 'Uber' }))
  fireEvent.click(showcaseSample())
  await sectionNamed('Sample Uber 2026')
  expect(screen.queryByRole('heading', { level: 2, name: 'Sample Netflix 2026' })).toBeNull()
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
  expect(samples()).toEqual(['Sample Uber 2026'])
  expect(errors).not.toHaveBeenCalled()
})

test('a sample, a lookup and a drop each send one event, by name alone', async () => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  stubGithub()
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  fireEvent.click(within(hero).getByRole('button', { name: 'See a sample wrap' }))
  await sectionNamed('Sample Netflix 2026')
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await sectionNamed('Netflix 2026')
  expect(sent.mock.calls).toEqual([['sample'], ['lookup'], ['drop']])
})

test('a failed lookup and an unsupported file send no event', async () => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  stubGithub({ userStatus: 404 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('nobody')
  await screen.findByRole('alert')
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File(['hello'], 'notes.txt')] },
  })
  await screen.findByText(/^Didn't find a supported export/)
  expect(sent).not.toHaveBeenCalled()
})

const oldNetflix = netflixCsv
  .split('\n')
  .filter((line, i) => i === 0 || line.includes(',2025-'))
  .join('\n')

test.each([
  [
    'a malformed export',
    () => [new File([badUberTrips], 'rider_lifetime_trips-0.csv')],
    'Uber 2026',
  ],
  [
    'an export with nothing in the year',
    () => [new File([oldNetflix], 'ViewingActivity.csv')],
    'Netflix 2026',
  ],
])('%s sends no drop event', async (_, files, heading) => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  render(<App holds={holds()} stage={stage()} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: files() },
  })
  await sectionNamed(heading)
  await new Promise((r) => setTimeout(r, 20))
  expect(sent).not.toHaveBeenCalled()
})

test('a lookup with no activity in the year sends no lookup event', async () => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  stubGithub({ commits: 0, pulls: 0, issues: 0 })
  render(<App holds={holds()} stage={stage()} />)
  lookUp('octocat')
  await sectionNamed('GitHub 2026')
  await new Promise((r) => setTimeout(r, 20))
  expect(sent).not.toHaveBeenCalled()
})

test.each([
  ['the hero', () => screen.getByRole('heading', { level: 1 })],
  ['the showcase', () => screen.getByRole('heading', { level: 2, name: "What's in a wrap" })],
  [
    'What leaves this tab',
    () => screen.getByRole('heading', { level: 2, name: 'What leaves this tab' }),
  ],
])(
  'a sample from %s shows it is opening, on that button only, and keeps it enabled',
  async (_, heading) => {
    render(<App holds={holds()} stage={stage()} />)
    const section = heading().closest('section')
    assert(section)
    fireEvent.click(within(section).getByRole('button', { name: 'See a sample wrap' }))
    const opening = screen.getByRole('button', { name: 'Opening sample…' })
    expect(section.contains(opening)).toBe(true)
    expect(opening.getAttribute('aria-busy')).toBe('true')
    expect(opening.hasAttribute('disabled')).toBe(false)
    expect(document.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    await screen.findByRole('heading', { level: 2, name: 'Sample Netflix 2026' })
    expect(screen.queryByRole('button', { name: 'Opening sample…' })).toBeNull()
    expect(document.querySelectorAll('[aria-busy="true"]')).toHaveLength(0)
  },
)

test('a second tap while the sample opens sends no second sample event', async () => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  render(<App holds={holds()} stage={stage()} />)
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  fireEvent.click(within(hero).getByRole('button', { name: 'See a sample wrap' }))
  fireEvent.click(within(hero).getByRole('button', { name: 'Opening sample…' }))
  await screen.findByRole('heading', { level: 2, name: 'Sample Netflix 2026' })
  await new Promise((r) => setTimeout(r, 20))
  expect(sent.mock.calls).toEqual([['sample']])
})
