// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'

import { loadFonts } from './fonts'

const stubFonts = (load: (font: string) => Promise<unknown>) =>
  Object.defineProperty(document, 'fonts', { value: { load }, configurable: true })

afterEach(() => {
  Reflect.deleteProperty(document, 'fonts')
})

test('loadFonts asks the browser for all three candy faces', async () => {
  const load = vi.fn(() => Promise.resolve([]))
  stubFonts(load)
  await loadFonts()
  const asked = load.mock.calls.map((c: unknown[]) => String(c[0]))
  expect(asked.some((f) => f.includes('Fredoka Variable'))).toBe(true)
  expect(asked.some((f) => f.includes('DM Sans Variable'))).toBe(true)
  expect(asked.some((f) => f.includes('DM Mono'))).toBe(true)
})

test('a face that fails to load does not block drawing', async () => {
  stubFonts(() => Promise.reject(new Error('offline')))
  await expect(loadFonts()).resolves.toBeUndefined()
})

test('a browser without the font loading API draws straight away', async () => {
  await expect(loadFonts()).resolves.toBeUndefined()
})
