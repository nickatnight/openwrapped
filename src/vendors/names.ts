import { vendors } from '.'
import { handleSources } from './handles'

export const vendorNames = vendors.map((v) => v.name)
export const sourceNames = [...vendorNames, ...handleSources.map((s) => s.name)]
// Spotify isn't a source, but "Wrapped" is its trademark, so the disclaimers name it first.
export const notAffiliatedWith = new Intl.ListFormat('en', { type: 'disjunction' }).format([
  'Spotify',
  ...sourceNames,
])
