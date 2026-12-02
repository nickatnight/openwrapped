import { useMemo, useState } from 'react'

import type { Slide, Vendor } from '../domain'
import { errorMessage } from '../errorMessage'
import { type Loaded, load } from '../ingest/load'
import type { Lookup } from '../vendors/handles'

/** `profiles` holds one wrap per profile when the export has two or more. */
export type Wrap = { name: string; slides: Slide[]; error?: string; profiles?: Wrap[] }

export const unsupportedFile = "Didn't find a supported export in that file."

export function useWraps(vendors: Vendor[], year: number) {
  const [loaded, setLoaded] = useState<Loaded[]>([])
  const [handleWraps, setHandleWraps] = useState(() => new Map<string, Wrap>())
  const [fileError, setFileError] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [busy, setBusy] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)

  async function addFiles(files: File[]) {
    setBusy(true)
    setFileError('')
    try {
      const found = await load(files, vendors)
      if (!found.length)
        setFileError(
          `${unsupportedFile} Pick your service under Works with for its step-by-step guide.`,
        )
      setLoaded(found)
    } catch (e) {
      setFileError(`Couldn't read that file: ${errorMessage(e)}`)
    }
    setBusy(false)
  }

  async function addHandle(name: string, lookup: Lookup) {
    setLookingUp(true)
    setLookupError('')
    try {
      const slides = await lookup(year, fetch)
      setHandleWraps((wraps) => new Map(wraps).set(name, { name, slides }))
    } catch (e) {
      setLookupError(errorMessage(e))
    }
    setLookingUp(false)
  }

  const fileWraps = useMemo(
    () =>
      loaded.map(({ vendor, files }): Wrap => {
        try {
          const profiles = vendor.profiles?.(files, year)
          return {
            name: vendor.name,
            slides: vendor.wrap(files, year),
            profiles: profiles?.[1] && profiles,
          }
        } catch (e) {
          return { name: vendor.name, slides: [], error: errorMessage(e) }
        }
      }),
    [loaded, year],
  )
  const wraps = useMemo(() => [...fileWraps, ...handleWraps.values()], [fileWraps, handleWraps])

  return { wraps, fileError, lookupError, busy, lookingUp, addFiles, addHandle }
}
