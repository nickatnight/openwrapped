// @vitest-environment jsdom
import { afterEach, assert, expect, test, vi } from 'vitest'

import { count, optedOut, track, trySaveOptOut, validId } from './analytics'

const ID = '00000000-0000-4000-8000-000000000000'
const trackers = () => document.querySelectorAll<HTMLScriptElement>('script[data-website-id]')
const setDoNotTrack = (value: string | null) =>
  Object.defineProperty(navigator, 'doNotTrack', { value, configurable: true })

const umami = () => {
  const spy = vi.fn()
  vi.stubGlobal('umami', { track: spy })
  return spy
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
  for (const s of trackers()) s.remove()
  setDoNotTrack(null)
})

test('only a UUID is a valid Umami website ID', () => {
  expect(validId(ID)).toBe(ID)
  expect(validId('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d')).toBe(
    'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  )
  for (const bad of [
    undefined,
    '',
    'openwrapped',
    `${ID}x`,
    ` ${ID}`,
    '00000000-0000-4000-8000-00000000000g',
    `${ID}"><script>`,
  ])
    expect(validId(bad)).toBeUndefined()
})

test('counting adds the vendored tracker once, sending page views to Umami Cloud', () => {
  count(ID)
  count(ID)
  expect(trackers()).toHaveLength(1)
  const s = trackers()[0]
  assert(s)
  expect(s.getAttribute('src')).toBe('/umami.js')
  expect({ ...s.dataset }).toEqual({
    websiteId: ID,
    hostUrl: 'https://gateway.umami.is',
    doNotTrack: 'true',
    excludeSearch: 'true',
    excludeHash: 'true',
    domains: 'openwrapped.com,www.openwrapped.com',
  })
})

test('without a valid website ID nothing is counted', () => {
  count(undefined)
  count('not-a-uuid')
  expect(trackers()).toHaveLength(0)
})

test("an opted-out visitor is not counted until they opt back in, using Umami's own flag", () => {
  expect(optedOut()).toBe(false)
  trySaveOptOut(true)
  expect(localStorage.getItem('umami.disabled')).toBeTruthy()
  expect(optedOut()).toBe(true)
  count(ID)
  expect(trackers()).toHaveLength(0)

  trySaveOptOut(false)
  expect(optedOut()).toBe(false)
  count(ID)
  expect(trackers()).toHaveLength(1)
})

test('Global Privacy Control stops counting', () => {
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true })
  try {
    count(ID)
    expect(trackers()).toHaveLength(0)
  } finally {
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: undefined,
      configurable: true,
    })
  }
})

test('Do Not Track stops counting', () => {
  setDoNotTrack('1')
  count(ID)
  expect(trackers()).toHaveLength(0)
})

test('storage that throws reads as not opted out and reports the failed save', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  expect(optedOut()).toBe(false)
  expect(trySaveOptOut(true)).toBe(false)
  expect(trySaveOptOut(false)).toBe(false)
})

test('a saved opt-out reports success', () => {
  expect(trySaveOptOut(true)).toBe(true)
  expect(trySaveOptOut(false)).toBe(true)
})

test('an event goes to the tracker by name alone, with no data', () => {
  const sent = umami()
  for (const name of ['sample', 'lookup', 'drop', 'save'] as const) track(name)
  expect(sent.mock.calls).toEqual([['sample'], ['lookup'], ['drop'], ['save']])
})

test('with no tracker on the page, an event is dropped without an error', () => {
  expect(() => track('save')).not.toThrow()
})

test('an opted-out visitor sends no event, even with the tracker already loaded', () => {
  const sent = umami()
  trySaveOptOut(true)
  track('drop')
  expect(sent).not.toHaveBeenCalled()
})

test('Do Not Track and Global Privacy Control send no event', () => {
  const sent = umami()
  setDoNotTrack('1')
  track('lookup')
  setDoNotTrack(null)
  Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true })
  try {
    track('lookup')
  } finally {
    Object.defineProperty(navigator, 'globalPrivacyControl', {
      value: undefined,
      configurable: true,
    })
  }
  expect(sent).not.toHaveBeenCalled()
})
