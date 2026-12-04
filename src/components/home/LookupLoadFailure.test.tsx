// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import App from './App'

vi.mock('@/lib/vendors/gitlab', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('a lookup whose code fails to load asks for a reload in the form and sends nothing', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<App holds={[]} stage={{ cards: [], label: '' }} />)
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Or try it with your handle' })).getByRole('radio', {
      name: 'GitLab',
    }),
  )
  fireEvent.change(screen.getByLabelText('GitLab username'), { target: { value: 'stanhu' } })
  fireEvent.click(screen.getByRole('button', { name: 'Look up' }))
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe("The lookup couldn't load. Reload the page to try again.")
  expect(alert.closest('form')).toBeTruthy()
  expect(fetch).not.toHaveBeenCalled()
})
