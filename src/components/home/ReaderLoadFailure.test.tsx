// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { netflixCsv } from '@/lib/vendors/fixtures'

import App from './App'
import { holds } from './holds'

vi.mock('@/lib/ingest/load', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

afterEach(cleanup)

test('a file reader that fails to load asks for a reload and frees the drop zone', async () => {
  render(<App holds={holds()} stage={{ cards: [], label: '' }} />)
  fireEvent.change(screen.getByLabelText(/drop export zips/i, { selector: 'input' }), {
    target: { files: [new File([netflixCsv], 'ViewingActivity.csv')] },
  })
  expect(screen.getByText('Reading your files…')).toBeTruthy()
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe("The file reader couldn't load. Reload the page to try again.")
  expect(screen.getByText('Drop export ZIPs here')).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2, name: 'Netflix 2026' })).toBeNull()
})
