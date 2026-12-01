// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { mount } from './mount'

const trackers = () => document.querySelectorAll('script[data-website-id]')

beforeEach(() => {
  document.getElementById('root')?.remove()
  document.body.append(Object.assign(document.createElement('div'), { id: 'root' }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  localStorage.clear()
  for (const s of trackers()) s.remove()
})

test('loading a page with a website ID counts it once', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  mount('faq', <main />)
  expect(trackers()).toHaveLength(1)
})

test('loading a page after opting out counts nothing', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  localStorage.setItem('umami.disabled', '1')
  mount('faq', <main />)
  expect(trackers()).toHaveLength(0)
})
