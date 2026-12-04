// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, expect, test, vi } from 'vitest'

import App from './App'

vi.mock('@/lib/vendors/samples', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

afterEach(cleanup)

test('a sample that fails to load asks for a reload, and a second try clears the alert first', async () => {
  render(
    <App
      holds={[{ name: 'Netflix', slides: [], pictures: [] }]}
      stage={{ cards: [], label: '' }}
    />,
  )
  const hero = screen.getByRole('heading', { level: 1 }).closest('section')
  assert(hero)
  const button = within(hero).getByRole('button', { name: 'See a sample wrap' })
  const message = "The sample couldn't load. Reload the page to try again."
  fireEvent.click(button)
  const alert = await screen.findByRole('alert')
  expect(alert.textContent).toBe(message)
  expect(hero.contains(alert)).toBe(true)
  expect(screen.queryByRole('heading', { level: 2, name: /^Sample / })).toBeNull()

  fireEvent.click(button)
  expect(screen.queryByRole('alert')).toBeNull()
  expect((await screen.findByRole('alert')).textContent).toBe(message)
})
