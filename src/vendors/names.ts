import { vendors } from '.'

export const vendorNames = vendors.map((v) => v.name)
export const sourceNames = [...vendorNames, 'GitHub']
