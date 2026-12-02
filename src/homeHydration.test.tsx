// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import hydrate from '@astrojs/react/client.js'
import { act, fireEvent, screen } from '@testing-library/react'
import { assert, expect, inject, test, vi } from 'vitest'

import App from './ui/App'

test('the built home page hydrates its pre-rendered app without a mismatch', async () => {
  const html = readFileSync(join(inject('builtSite').counted, 'index.html'), 'utf8')
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  const island = document.querySelector('astro-island[client="load"]')
  assert(island instanceof HTMLElement)
  const heading = screen.getByRole('heading', { level: 1 })
  Element.prototype.scrollIntoView = () => {}
  // React reports a mismatch, or any error while hydrating, through console.error.
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})

  // What Astro's island loader does once the chunks arrive, with the shipped renderer.
  await act(async () => hydrate(island)(App, {}, {}, { client: 'load' }))

  expect(errors.mock.calls).toEqual([])
  // Hydrated in place: the build's heading is still the one on screen, and React now handles events.
  expect(screen.getByRole('heading', { level: 1 })).toBe(heading)
  const form = screen.getByLabelText('Or use your GitHub handle').closest('form')
  assert(form)
  fireEvent.submit(form)
  expect(screen.getByRole('alert').textContent).toBe('Type your GitHub handle.')
})
