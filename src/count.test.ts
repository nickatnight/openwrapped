// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const trackers = () => document.querySelectorAll('script[data-website-id]')
// The script counts on import, as when a page loads it.
const loadPage = () => import('./count')

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllEnvs()
  localStorage.clear()
  for (const s of trackers()) s.remove()
})

test('loading a page with a website ID counts it once', async () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  await loadPage()
  expect(trackers()).toHaveLength(1)
})

test('loading a page after opting out counts nothing', async () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  localStorage.setItem('umami.disabled', '1')
  await loadPage()
  expect(trackers()).toHaveLength(0)
})
