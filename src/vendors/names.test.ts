import { expect, test } from 'vitest'

import { vendors } from '.'
import { vendorNames } from './names'

test('the parser-free name list matches the vendor registry', () => {
  expect(vendorNames).toEqual(vendors.map((v) => v.name))
})
