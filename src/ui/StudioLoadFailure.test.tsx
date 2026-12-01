// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { netflixCsv } from '../vendors/fixtures'
import App from './App'

// A tab opened before a deploy asks for a hashed studio chunk that no longer exists.
vi.mock('../video/VideoStudio', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
})
afterEach(cleanup)

test('a studio that fails to load says so and keeps the wrap on the page', async () => {
  render(<App />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i), {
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
