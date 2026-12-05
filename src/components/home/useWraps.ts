import { useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics'
import { errorMessage } from '@/lib/errorMessage'
import { type HandleSource, type Lookup, retrySeconds } from '@/lib/vendors/handles'
import type { ProfileWrap, Slide, Vendor } from '@/types/domain'

export type Wrap = {
  name: string
  slides: Slide[]
  error?: string
  profiles?: ProfileWrap[]
  sample?: boolean
  /** The address that runs this wrap's lookup again, for wraps made from a handle. */
  link?: string
}

export const unsupportedFile = "Didn't find a supported export in that file."

export function useWraps(vendors: Vendor[], year: number) {
  const [fileWraps, setFileWraps] = useState<Wrap[]>([])
  const [handleWraps, setHandleWraps] = useState(() => new Map<string, Wrap>())
  const [fileError, setFileError] = useState('')
  const [lookupError, setLookupError] = useState('')
  const [busy, setBusy] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)
  const [sample, setSample] = useState<Wrap>()
  const [sampleError, setSampleError] = useState('')
  const [sampleLoading, setSampleLoading] = useState(false)
  const [retryIn, setRetryIn] = useState<number>()
  const [pages, setPages] = useState(0)
  // Bumped by every new lookup, cancel and unmount, so a countdown left behind stops.
  const runs = useRef(0)
  useEffect(() => () => void runs.current++, [])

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
      if (!found.length)
        setFileError(
          `${unsupportedFile} Open your service's guide in this section to see which file to drop.`,
        )
      const made = found.map(({ vendor, files }): Wrap => {
        try {
          return { name: vendor.name, ...vendor.wrap(files, year) }
        } catch (e) {
          return { name: vendor.name, slides: [], error: errorMessage(e) }
        }
      })
      setFileWraps(made)
      if (made.some((w) => !w.error && w.slides.length)) track('drop')
    } catch (e) {
      setFileError(`Couldn't read that file: ${errorMessage(e)}`)
    } finally {
      setBusy(false)
    }
  }

  async function addHandle(source: HandleSource, lookup: Lookup) {
    const { name } = source
    const run = ++runs.current
    setRetryIn(undefined)
    setPages(0)
    setLookingUp(true)
    setLookupError('')
    // Every answer a lookup reads is one page, so the count needs nothing from the vendors.
    const get = async (url: string, init: RequestInit) => {
      const res = await fetch(url, init)
      setPages((n) => n + 1)
      return res
    }
    try {
      const slides = await lookup.run(year, get)
      // replaceState, so Back still leaves the page and only the latest lookup is in the address.
      const link = new URL(
        `?${new URLSearchParams({ [source.key]: lookup.handle })}`,
        location.href,
      )
      history.replaceState(history.state, '', link)
      setHandleWraps((wraps) => new Map(wraps).set(name, { name, slides, link: link.href }))
      if (slides.length) track('lookup')
    } catch (e) {
      setLookupError(errorMessage(e))
      const seconds = retrySeconds(e)
      if (seconds) void retry(run, seconds, source, lookup)
    }
    setLookingUp(false)
  }

  async function retry(run: number, seconds: number, source: HandleSource, lookup: Lookup) {
    for (let left = seconds; left > 0; left--) {
      if (runs.current !== run) return
      setRetryIn(left)
      await new Promise((r) => setTimeout(r, 1000))
    }
    if (runs.current === run) void addHandle(source, lookup)
  }

  function cancelRetry() {
    runs.current++
    setRetryIn(undefined)
  }

  async function addSample(name: string) {
    setSampleError('')
    setSampleLoading(true)
    const samples = await import('@/lib/vendors/samples').catch(() => undefined)
    setSampleLoading(false)
    const found = samples?.sampleNames.find((n) => n === name)
    if (!samples || !found) {
      setSampleError("The sample couldn't load. Reload the page to try again.")
      return
    }
    setSample({ name: found, slides: samples.sampleSlides(found), sample: true })
    track('sample')
  }

  const wraps = useMemo(
    () => [...fileWraps, ...handleWraps.values(), ...(sample ? [sample] : [])],
    [fileWraps, handleWraps, sample],
  )

  return {
    wraps,
    fileError,
    lookupError,
    sampleError,
    sampleLoading,
    busy,
    lookingUp,
    retryIn,
    pages,
    addFiles,
    addHandle,
    cancelRetry,
    addSample,
  }
}
