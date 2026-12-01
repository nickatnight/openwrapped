// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { strToU8, zipSync } from 'fflate'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { vendors } from '../vendors'
import { netflixCsv, uberEats, uberEatsCsv, uberTrips, uberTripsCsv } from '../vendors/fixtures'
import App from './App'
import { Layout } from './Layout'

const fileDrag = { dataTransfer: { types: ['Files'] } }

const getDropZone = () => {
  const zone = screen.getByLabelText(/drop export zips/i).closest('label')
  assert(zone)
  return zone
}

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
  )
  assert(uber)
  expect(within(uber).getByRole('alert').textContent).toMatch(/^Couldn't parse this export: .*\$/)
  expect(screen.getByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('dropping files onto the drop zone reads them like picking them', async () => {
  render(<App />)
  const dropZone = getDropZone()
  fireEvent.drop(dropZone, {
    dataTransfer: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeTruthy()
})

test('the drop zone returns to idle after files are dropped on it', async () => {
  render(<App />)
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
  render(<App />)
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

test('each service card shows its export steps in full', () => {
  render(<App />)
  const cards = document.querySelectorAll('#how .vendors li')
  expect([...cards].map((li) => li.querySelector('p')?.textContent)).toEqual(
    vendors.map((v) => v.how),
  )
})

test('the drop zone says it is reading while files load', async () => {
  render(<App />)
  const dropZone = getDropZone()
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
  const href = screen.getByRole('link', { name: /get your data/i }).getAttribute('href')
  assert(href)
  const guide = document.querySelector<HTMLElement>(href)
  assert(guide)
  expect(within(guide).getAllByRole('list')[0]?.children).toHaveLength(3)
  for (const v of vendors) expect(within(guide).getByRole('heading', { name: v.name })).toBeTruthy()
})

test('the drop zone stays ready while the drag moves over its own text', () => {
  render(<App />)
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
  render(<App />)
  const dropZone = getDropZone()
  const button = within(dropZone).getByText(/or choose files/i)
  fireEvent.dragEnter(button, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(button, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging text over the drop zone does not offer to read it', () => {
  render(<App />)
  const dropZone = getDropZone()
  fireEvent.dragEnter(dropZone, { dataTransfer: { types: ['text/plain'] } })
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('a leave without a matching enter does not stick a later file drag', () => {
  render(<App />)
  const dropZone = getDropZone()
  fireEvent.dragLeave(dropZone, fileDrag)
  fireEvent.dragEnter(dropZone, fileDrag)
  fireEvent.dragLeave(dropZone, fileDrag)
  expect(within(dropZone).queryByText(/let go/i)).toBeNull()
})

test('dragging files over the drop zone shows it is ready to take them', () => {
  render(<App />)
  const dropZone = getDropZone()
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
  )
  assert(netflix)
  const details = netflix.querySelector('details')
  assert(details)
  details.open = true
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
  render(<App />)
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
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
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
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  const details = document.querySelector('details')
  assert(details)
  details.open = true
  expect(await screen.findByRole('combobox', { name: 'Size' })).toBeTruthy()
  expect(screen.queryByRole('combobox', { name: /template/i })).toBeNull()
})

test('export waits for the fonts that cover its text before it starts', async () => {
  const { release: fontsLoaded, asked } = holdFonts()
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    const exportButton = await screen.findByRole('button', { name: 'Export MP4' })
    const before = asked.length
    fireEvent.click(exportButton)
    asksForDrawnText(asked.slice(before))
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
      // Only text a viewer can see: drawn at 85% opacity or more.
      fillText: (text: string) => alpha >= 0.85 && texts.push(text),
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

/** Holds document.fonts.load until released, recording the text each call asks to cover. */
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

// A show whose name needs the latin-ext subsets, so a load without the drawn text would miss them.
const accentedCsv = `${netflixCsv}Sam,2026-03-04 20:00:00,00:30:00,,Łódź Nights: Season 1: One,,iPhone,00:30:00,00:30:00,US (United States)\n`
const asksForDrawnText = (asked: string[]) => {
  // One load per face: display, body and label.
  expect(asked.length).toBeGreaterThanOrEqual(3)
  for (const text of asked) expect(text).toContain('Ł')
}

test('the preview waits for the fonts that cover its text before it draws', async () => {
  const drawn = stubCanvas()
  const { release, asked } = holdFonts()
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('combobox', { name: 'Size' })
    await new Promise((r) => setTimeout(r, 20))
    expect(drawn.size).toBe(0)
    // The first drop in a file also runs the lazy studio's blank font warm-up, which draws nothing.
    asksForDrawnText(asked.filter((text) => text.trim()))
    release()
    // Paused at the start, the preview shows the settled intro rather than its blank first frame.
    await waitFor(() =>
      expect([...drawn.values()][0]).toEqual(expect.arrayContaining(['Your 2026', 'Netflix'])),
    )
  } finally {
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
  }
})

test('Save image waits for the fonts that cover its text, then downloads the share card as a PNG at the chosen size', async () => {
  // downloadBlob revokes its URL a second later; fake timers let the test run that before restoring URL.
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  const drawn = stubCanvas()
  const saved: { name: string; canvas?: HTMLCanvasElement }[] = []
  const encoded: HTMLCanvasElement[] = []
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    done,
  ) {
    encoded.push(this)
    done(new Blob(['png'], { type: 'image/png' }))
  })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, canvas: encoded.at(-1) })
  })
  URL.createObjectURL = () => 'blob:share'
  URL.revokeObjectURL = () => {}
  const { release, asked } = holdFonts()
  try {
    render(<App />)
    fireEvent.change(screen.getByLabelText(/drop export zips/i), {
      target: { files: [new File([accentedCsv], 'ViewingActivity.csv')] },
    })
    await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
    fireEvent.change(await screen.findByRole('combobox', { name: 'Size' }), {
      target: { value: '1:1 (Feed)' },
    })
    const before = asked.length
    fireEvent.click(screen.getByRole('button', { name: 'Save image' }))
    asksForDrawnText(asked.slice(before))
    await new Promise((r) => setTimeout(r, 20))
    expect(saved).toEqual([])
    release()
    await waitFor(() => expect(saved.map((s) => s.name)).toEqual(['netflix-2026-wrapped.png']))
    const image = saved[0]?.canvas
    assert(image)
    expect([image.width, image.height]).toEqual([1080, 1080])
    expect(drawn.get(image)).toEqual(expect.arrayContaining(['Netflix 2026', 'openwrapped.com']))
  } finally {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
    Reflect.deleteProperty(URL, 'createObjectURL')
    Reflect.deleteProperty(URL, 'revokeObjectURL')
  }
})
