import { expect, test } from 'vitest'

import { vendors } from '.'
import { handleSources } from './handles'
import { sourceNames, vendorNames } from './names'

test('the parser-free name list matches the vendor registry', () => {
  expect(vendorNames).toEqual(vendors.map((v) => v.name))
})

test('the parser-free source list is the file vendors, then the handle sources', () => {
  expect(sourceNames).toEqual([...vendorNames, ...handleSources.map((s) => s.name)])
})
