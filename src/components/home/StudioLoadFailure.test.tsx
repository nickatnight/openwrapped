// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { netflixCsv } from '@/lib/vendors/fixtures'

import App from './App'
import { holds } from './holds'

vi.mock('@/components/studio/VideoStudio', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
})
afterEach(cleanup)

test('a studio that fails to load says so and keeps the wrap on the page', async () => {
  render(<App holds={holds()} stage={{ cards: [], label: '' }} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  const heading = await screen.findByRole('heading', { level: 2, name: 'Netflix 2026' })
  expect((await screen.findByRole('alert')).textContent).toMatch(
    /video tools couldn't load.*reload/i,
  )
  const section = heading.closest('section')
  assert(section)
  expect(within(section).getAllByRole('article').length).toBeGreaterThan(0)
  expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()
})
