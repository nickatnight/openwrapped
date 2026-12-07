// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { netflixCsv, uberTripsCsv } from '@/lib/vendors/fixtures'

import App from './App'

vi.mock('@/lib/vendors/parsers', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
})
afterEach(cleanup)

test("parsers that fail to load ask for a reload on every dropped vendor's section", async () => {
  render(<App holds={[]} stage={{ cards: [], label: '' }} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([uberTripsCsv], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })
  await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })
  for (const name of ['Uber 2026', 'Netflix 2026']) {
    const section = screen.getByRole('heading', { level: 2, name }).closest('section')
    assert(section)
    expect(within(section).getByRole('alert').textContent).toBe(
      "Couldn't read this export: The file reader couldn't load. Reload the page to try again.",
    )
  }
})
