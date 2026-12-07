// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { netflixCsv, uberTripsCsv } from '@/lib/vendors/fixtures'

import App from './App'

vi.mock('@/lib/vendors/uber', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
})
afterEach(cleanup)

test("a parser that fails to load asks for a reload on its vendor's section, and the others still wrap", async () => {
  render(<App holds={[]} stage={{ cards: [], label: '' }} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: {
      files: [
        new File([uberTripsCsv], 'rider_lifetime_trips-0.csv'),
        new File([netflixCsv], 'ViewingActivity.csv'),
      ],
    },
  })
  const uber = (await screen.findByRole('heading', { level: 2, name: 'Uber 2026' })).closest(
    'section',
  )
  assert(uber)
  expect(within(uber).getByRole('alert').textContent).toBe(
    "Couldn't read this export: The file reader couldn't load. Reload the page to try again.",
  )
  const netflix = screen.getByRole('heading', { level: 2, name: 'Netflix 2026' }).closest('section')
  assert(netflix)
  expect(within(netflix).queryByRole('alert')).toBeNull()
})
