// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'

import { loadFonts, sceneText } from './fonts'
import { buildScenes } from './timeline'

const stubFonts = (load: (font: string, text?: string) => Promise<unknown>) =>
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

test('loadFonts asks for every face with the text it will draw, so other subsets load too', async () => {
  const load = vi.fn<(font: string, text?: string) => Promise<unknown>>(() => Promise.resolve([]))
  stubFonts(load)
  await loadFonts('Łódź')
  expect(load.mock.calls.map((c) => c[1])).toEqual(['Łódź', 'Łódź', 'Łódź'])
})

test('sceneText covers what the video draws: names, labels in capitals, formatted values', () => {
  const scenes = buildScenes('Uber', 2026, [
    {
      kind: 'stat',
      title: 'Spent',
      value: 12.5,
      format: { style: 'currency', currency: 'EUR' as never },
    },
    { kind: 'ranking', title: 'Top cities', unit: 'rides', items: [{ label: 'Łódź', count: 3 }] },
  ])
  const text = sceneText(scenes)
  for (const ch of ['Ł', 'ó', 'ź', 'Ó', 'Ź', '€', 'U', 'openwrapped.com'.charAt(0)])
    expect(text).toContain(ch)
})
