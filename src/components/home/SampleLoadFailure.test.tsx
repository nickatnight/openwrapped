// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, assert, expect, test, vi } from 'vitest'

import App from './App'

vi.mock('@/lib/vendors/samples', async () => {
  throw new TypeError('Failed to fetch dynamically imported module')
})

afterEach(cleanup)

afterEach(() => vi.unstubAllGlobals())

test.each([
  ['the hero', () => screen.getByRole('heading', { level: 1 })],
  ['the showcase', () => screen.getByRole('heading', { level: 2, name: "What's in a wrap" })],
  [
    'What leaves this tab',
    () => screen.getByRole('heading', { level: 2, name: 'What leaves this tab' }),
  ],
])(
  'a sample from %s that fails to load asks for a reload there, sends no event, and a second try clears the alert first',
  async (_, heading) => {
    const sent = vi.fn()
    vi.stubGlobal('umami', { track: sent })
    render(
      <App
        holds={[{ name: 'Netflix', slides: [], pictures: [] }]}
        stage={{ cards: [], label: '' }}
      />,
    )
    const section = heading().closest('section')
    assert(section)
    const button = within(section).getByRole('button', { name: 'See a sample wrap' })
    const message = "The sample couldn't load. Reload the page to try again."
    fireEvent.click(button)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe(message)
    expect(section.contains(alert)).toBe(true)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.queryByRole('heading', { level: 2, name: /^Sample / })).toBeNull()

    fireEvent.click(button)
    expect(screen.queryByRole('alert')).toBeNull()
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(sent).not.toHaveBeenCalled()
  },
)
