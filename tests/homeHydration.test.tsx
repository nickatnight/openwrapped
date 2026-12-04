// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import hydrate from '@astrojs/react/client.js'
import { act, fireEvent, screen } from '@testing-library/react'
import axe from 'axe-core'
import { assert, expect, inject, onTestFinished, test, vi } from 'vitest'

import App from '@/components/home/App'
import { holds, stage } from '@/components/home/holds'

import { TEST_UMAMI_ID } from './builtSite.setup'

const violations = async () => (await axe.run(document.body)).violations.map((v) => v.id)

test('the built home page hydrates its pre-rendered app without a mismatch or axe violations', async () => {
  const html = readFileSync(join(inject('builtSite').counted, 'index.html'), 'utf8')
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML
  // Browsers mute a video that is parsed with the muted attribute; jsdom does not, and React would report a mismatch.
  for (const video of document.querySelectorAll('video')) video.muted = video.hasAttribute('muted')
  const island = document.querySelector('astro-island[client="load"]')
  assert(island instanceof HTMLElement)
  const props = island.getAttribute('props') ?? ''
  for (const hold of holds())
    for (const text of [hold.name, ...hold.slides, ...hold.pictures.flat()])
      expect(props).toContain(JSON.stringify(text))
  for (const text of [stage().label, ...stage().cards])
    expect(props).toContain(JSON.stringify(text))
  const heading = screen.getByRole('heading', { level: 1 })
  expect(await violations()).toEqual([])
  Element.prototype.scrollIntoView = () => {}
  onTestFinished(() => {
    delete (Element.prototype as Partial<Element>).scrollIntoView
  })
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  // The page was built counting, and the client bundle inlines the same ID, so What leaves this tab renders alike.
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', TEST_UMAMI_ID)

  await act(async () =>
    hydrate(island)(App, { holds: holds(), stage: stage() }, {}, { client: 'load' }),
  )

  expect(errors.mock.calls).toEqual([])
  expect(screen.getByRole('heading', { level: 1 })).toBe(heading)
  expect(await violations()).toEqual([])
  const form = screen.getByLabelText('GitHub handle').closest('form')
  assert(form)
  fireEvent.submit(form)
  expect(screen.getByRole('alert').textContent).toBe('Type your GitHub handle.')
})
