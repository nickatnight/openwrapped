import { expect, test } from 'vitest'

import { mostCommon } from './stats'

test('mostCommon picks the most frequent item, or empty for no items', () => {
  expect(mostCommon(['iPhone', 'Apple TV', 'Apple TV'])).toBe('Apple TV')
  expect(mostCommon([])).toBe('')
})
