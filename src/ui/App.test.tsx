// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { strToU8, zipSync } from 'fflate'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { vendors } from '../vendors'
import { netflixCsv, uberEatsCsv, uberTrips, uberTripsCsv } from '../vendors/fixtures'
import App from './App'
import { Layout } from './Layout'

const fileDrag = { dataTransfer: { types: ['Files'] } }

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
})
afterEach(cleanup)

test('dropping a Netflix export shows its wrap', async () => {
  render(<App />)
  const zip = zipSync({
    'netflix-report/CONTENT_INTERACTION/ViewingActivity.csv': strToU8(netflixCsv),
  })
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File([zip], 'netflix.zip')] },
  })

  const heading = await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  const section = heading.closest('section')!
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
  expect([...section.querySelectorAll('.value[data-short]')].map((v) => v.textContent)).toEqual([
    '2',
    '1',
  ])
})

test('the page brings the results into view after a load', async () => {
  render(<App />)
  expect(scrolledTo).toEqual([])
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  const heading = await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  await waitFor(() => expect(scrolledTo.some((el) => el.contains(heading))).toBe(true))
})

test('a malformed Uber currency shows an error on that wrap and keeps the page', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: {
      files: [
        new File([badUberTrips], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })

  const uber = (await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })).closest(
    'section',
  )!
  expect(within(uber).getByRole('alert').textContent).toMatch(/^Couldn't parse this export: .*\$/)
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('dropping files onto the drop zone reads them like picking them', async () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('the drop zone returns to idle after files are dropped on it', async () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
  expect(within(dropZone).getByText(/drop export zips/i)).toBeTruthy()
})

test('a drag after a drop still resets when it leaves', async () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('each service card shows its export steps in full', () => {
  render(<App />)
  const cards = document.querySelectorAll('#how .vendors li')
  expect([...cards].map((li) => li.querySelector('p')!.textContent)).toEqual(
    vendors.map((v) => v.how),
  )
})

test('the drop zone says it is reading while files load', async () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(within(dropZone).getByText(/reading/i)).toBeTruthy()
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect(within(dropZone).queryByText(/reading/i)).toBeNull()
})

test('the example slides in the hero are not mistaken for a real wrap', () => {
  render(<App />)
  expect(screen.getByText(/example slides/i)).toBeTruthy()
  expect(screen.queryAllByRole('heading', { level: 2, name: /2026/ })).toEqual([])
  expect(screen.queryAllByRole('article')).toEqual([])
})

test('the header link leads to export steps for every supported service', () => {
  render(
    <Layout page="home">
      <App />
    </Layout>,
  )
  const href = screen.getByRole('link', { name: /get your data/i }).getAttribute('href')!
  const guide = document.querySelector<HTMLElement>(href)!
  expect(within(guide).getAllByRole('list')[0]!.children).toHaveLength(3)
  for (const v of vendors) expect(within(guide).getByRole('heading', { name: v.name })).toBeTruthy()
})

test('the drop zone stays ready while the drag moves over its own text', () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragEnter(dropZone, fileDrag)
  const title = within(dropZone).getByText(/let go/i)
  fireEvent.dragEnter(title, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeTruthy()
  fireEvent.dragLeave(title, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('a drag that starts on the choose-files button and leaves without dropping resets the zone', () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  const button = within(dropZone).getByText(/or choose files/i)
  fireEvent.dragEnter(button, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(button, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging text over the drop zone does not offer to read it', () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragEnter(dropZone, { dataTransfer: { types: ['text/plain'] } })
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('a leave without a matching enter does not stick a later file drag', () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragLeave(dropZone, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging files over the drop zone shows it is ready to take them', () => {
  render(<App />)
  const dropZone = screen.getByLabelText(/drop export zips/i).closest('label')!
  fireEvent.dragEnter(dropZone, fileDrag)
  expect(within(dropZone).getByText(/let go/i)).toBeTruthy()
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
  expect(screen.getByLabelText(/drop export zips/i)).toBeTruthy()
})

test('a file with no supported export says so', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File(['hello'], 'notes.txt')] },
  })
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Didn't find a supported export/)
})

test('a corrupt ZIP says the file could not be read', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File(['not a zip'], 'export.zip')] },
  })
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Couldn't read that file: /)
})

const violations = async () =>
  (await axe.run(document.body)).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )

test('the page has no axe violations before and after a drop', async () => {
  render(
    <Layout page="home">
      <App />
    </Layout>,
  )
  expect(await violations()).toEqual([])

  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: {
      files: [
        new File([badUberTrips], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })
  const netflix = (await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })).closest(
    'section',
  )!
  netflix.querySelector('details')!.open = true
  expect(screen.getByRole('alert')).toBeTruthy()
  expect(await violations()).toEqual([])
})

test('dropping the two loose Uber CSVs shows rides and Eats in one Uber wrap', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: {
      files: [
        new File([uberTripsCsv], 'rider_lifetime_trips-0.csv'),
        new File([uberEatsCsv], 'eats_order_details-0.csv'),
      ],
    },
  })

  const uber = (await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })).closest(
    'section',
  )!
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

test('the video studio offers a size but no template to pick', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  document.querySelector('details')!.open = true
  expect(screen.getByRole('combobox', { name: 'Size' })).toBeTruthy()
  expect(screen.queryByRole('combobox', { name: /template/i })).toBeNull()
})

test('export waits for the video fonts before it starts', async () => {
  let fontsLoaded = () => {}
  const pending = new Promise<void>((resolve) => (fontsLoaded = resolve))
  Object.defineProperty(document, 'fonts', { value: { load: () => pending }, configurable: true })
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    fireEvent.click(screen.getByRole('button', { name: 'Export MP4' }))
    expect(screen.getByRole('button', { name: 'Save image' })).toHaveProperty('disabled', true)
    // jsdom has no VideoEncoder, so a started export fails at once with a readable error.
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('alert')).toBeNull()
    fontsLoaded()
    expect((await screen.findByRole('alert')).textContent).toMatch(/can't encode video/)
  } finally {
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('Save image stays disabled until its own save finishes', async () => {
  let fontsLoaded = () => {}
  const pending = new Promise<void>((resolve) => (fontsLoaded = resolve))
  Object.defineProperty(document, 'fonts', { value: { load: () => pending }, configurable: true })
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    const save = await screen.findByRole('button', { name: 'Save image' })
    fireEvent.click(save)
    expect(save).toHaveProperty('disabled', true)
    fontsLoaded()
    // jsdom can't draw, so the save ends in an error, and the button comes back.
    await screen.findByRole('alert')
    expect(save).toHaveProperty('disabled', false)
  } finally {
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('Save image downloads the share card as a PNG at the chosen size', async () => {
  const drawn: { w: number; h: number; texts: string[] }[] = []
  // jsdom has no 2D canvas, so stand in a context that only records the text it is asked to draw.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const frame = { w: this.width, h: this.height, texts: [] as string[] }
    drawn.push(frame)
    const stub: Record<string, unknown> = {
      fillText: (text: string) => frame.texts.push(text),
      measureText: (text: string) => ({ width: text.length * 10 }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
    }
    return new Proxy(stub, { get: (t, k: string) => t[k] ?? (() => {}), set: () => true }) as never
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
    done(new Blob(['png'], { type: 'image/png' })),
  )
  URL.createObjectURL = () => 'blob:share'
  const saved: string[] = []
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download)
  })
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    fireEvent.change(screen.getByRole('combobox', { name: 'Size' }), {
      target: { value: '1:1 (Feed)' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save image' }))
    await waitFor(() => expect(saved).toEqual(['netflix-2026-wrapped.png']))
    const image = drawn.at(-1)!
    expect([image.w, image.h]).toEqual([1080, 1080])
    expect(image.texts).toEqual(expect.arrayContaining(['Netflix 2026', 'openwrapped.com']))
  } finally {
    vi.restoreAllMocks()
  }
})
