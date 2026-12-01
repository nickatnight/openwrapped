import { expect, test } from 'vitest'

import { cspFor } from './csp'

const withoutAnalytics =
  "default-src 'self'; connect-src 'none'; img-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"

test('without a website ID the policy allows no network at all', () => {
  expect(cspFor(undefined)).toBe(withoutAnalytics)
  expect(cspFor('')).toBe(withoutAnalytics)
})

test('an invalid website ID is treated as none', () => {
  expect(cspFor('evil.com')).toBe(withoutAnalytics)
  expect(cspFor('x; connect-src *')).toBe(withoutAnalytics)
})

test("a valid website ID opens only Umami Cloud's collection endpoint; the tracker itself is served from 'self'", () => {
  expect(cspFor('00000000-0000-4000-8000-000000000000')).toBe(
    "default-src 'self'; connect-src https://gateway.umami.is/api/send; img-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
  )
})
