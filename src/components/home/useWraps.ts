import { useMemo, useState } from 'react'

import { track } from '@/lib/analytics'
import { errorMessage } from '@/lib/errorMessage'
import type { Loaded } from '@/lib/ingest/load'
import type { Lookup } from '@/lib/vendors/handles'
import type { ProfileWrap, Slide, Vendor } from '@/types/domain'

export type Wrap = {
  name: string
  slides: Slide[]
  error?: string
  profiles?: ProfileWrap[]
  sample?: boolean
}

export const unsupportedFile = "Didn't find a supported export in that file."

export function useWraps(vendors: Vendor[], year: number) {
  const [loaded, setLoaded] = useState<Loaded[]>([])
  const [handleWraps, setHandleWraps] = useState(() => new Map<string, Wrap>())
  const [fileError, setFileError] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [busy, setBusy] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)
  const [sample, setSample] = useState<Wrap>()
  const [sampleError, setSampleError] = useState('')

  async function addFiles(files: File[]) {
    setBusy(true)
    setFileError('')
    try {
      const reader = await import('@/lib/ingest/load').catch(() => undefined)
      if (!reader) {
        setFileError("The file reader couldn't load. Reload the page to try again.")
        return
      }
      const found = await reader.load(files, vendors)
      if (found.length) track('drop')
      else
        setFileError(
          `${unsupportedFile} Your service's guide, beside the drop zone, says which file to drop.`,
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
      track('lookup')
    } catch (e) {
      setLookupError(errorMessage(e))
    }
    setLookingUp(false)
  }

  async function addSample(name: string) {
    setSampleError('')
    const samples = await import('@/lib/vendors/samples').catch(() => undefined)
    const found = samples?.sampleNames.find((n) => n === name)
    if (!samples || !found) {
      setSampleError("The sample couldn't load. Reload the page to try again.")
      return
    }
    setSample({ name: found, slides: samples.sampleSlides(found), sample: true })
    track('sample')
  }

  const fileWraps = useMemo(
    () =>
      loaded.map(({ vendor, files }): Wrap => {
        try {
          return { name: vendor.name, ...vendor.wrap(files, year) }
        } catch (e) {
          return { name: vendor.name, slides: [], error: errorMessage(e) }
        }
      }),
    [loaded, year],
  )
  const wraps = useMemo(
    () => [...fileWraps, ...handleWraps.values(), ...(sample ? [sample] : [])],
    [fileWraps, handleWraps, sample],
  )

  return {
    wraps,
    fileError,
    lookupError,
    sampleError,
    busy,
    lookingUp,
    addFiles,
    addHandle,
    addSample,
  }
}
