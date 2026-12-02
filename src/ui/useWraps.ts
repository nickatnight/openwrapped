import { useMemo, useState } from 'react'

import type { Slide, Vendor } from '../domain'
import { errorMessage } from '../errorMessage'
import { type Loaded, load } from '../ingest/load'
import type { Lookup } from '../vendors/handles'

export type Wrap = { name: string; slides: Slide[]; error?: string }

export function useWraps(vendors: Vendor[], year: number) {
  const [loaded, setLoaded] = useState<Loaded[]>([])
  // One wrap per handle source, in the order first looked up; a repeat lookup replaces that source's wrap.
  const [handleWraps, setHandleWraps] = useState<Record<string, Wrap>>({})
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
        setFileError("Didn't find a supported export in that file. Check the export steps below.")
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
      setHandleWraps((w) => ({ ...w, [name]: { name, slides } }))
    } catch (e) {
      setLookupError(errorMessage(e))
    }
    setLookingUp(false)
  }

  const fileWraps = useMemo(
    () =>
      loaded.map(({ vendor, files }): Wrap => {
        try {
          return { name: vendor.name, slides: vendor.wrap(files, year) }
        } catch (e) {
          return { name: vendor.name, slides: [], error: errorMessage(e) }
        }
      }),
    [loaded, year],
  )
  const wraps = useMemo(
    () => [...fileWraps, ...Object.values(handleWraps)],
    [fileWraps, handleWraps],
  )

  return { wraps, fileError, lookupError, busy, lookingUp, addFiles, addHandle }
}
