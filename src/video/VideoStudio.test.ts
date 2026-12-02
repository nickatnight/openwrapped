import { expect, test } from 'vitest'

import { downloadName } from './VideoStudio'

test('a download is named for the vendor and year', () => {
  expect(downloadName('Netflix', 2026)).toBe('netflix-2026-wrapped')
})

test("a profile's download adds the profile, lowercased, with other characters as one dash", () => {
  expect(downloadName('Netflix · Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix\u00a0· Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix · Mary Jo (kids)', 2026)).toBe('netflix-mary-jo-kids-2026-wrapped')
  expect(downloadName('Netflix · Zoë', 2026)).toBe('netflix-zo-2026-wrapped')
})
