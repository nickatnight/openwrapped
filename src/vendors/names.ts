import { vendors } from '.'
import { handleSources } from './handles'

export const vendorNames = vendors.map((v) => v.name)
export const sourceNames = [...vendorNames, ...handleSources.map((s) => s.name)]
