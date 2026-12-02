import { useMemo, useState } from 'react'

import type { ProfileWrap, Slide, Vendor } from '../domain'
import { errorMessage } from '../errorMessage'
import type { Loaded } from '../ingest/load'
import type { Lookup } from '../vendors/handles'

export type Wrap = { name: string; slides: Slide[]; error?: string; profiles?: ProfileWrap[] }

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
      // Loaded on the first drop, so the unzip code stays out of the index page.
      const reader = await import('../ingest/load').catch(() => undefined)
      if (!reader) {
        setFileError("The file reader couldn't load. Reload the page to try again.")
        return
      }
      const found = await reader.load(files, vendors)
      if (!found.length)
        setFileError(
          `${unsupportedFile} Pick your service under Works with for its step-by-step guide.`,
        )
      setLoaded(found)
    } catch (e) {
      setFileError(`Couldn't read that file: ${errorMessage(e)}`)
    } finally {
      setBusy(false)
    }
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
            profiles: profiles && profiles.length > 1 ? profiles : undefined,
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
