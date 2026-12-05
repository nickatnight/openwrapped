import { useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics'
import { errorMessage } from '@/lib/errorMessage'
import { type HandleSource, type Lookup, RetryLater } from '@/lib/vendors/handles'
import type { ProfileWrap, Slide, Vendor } from '@/types/domain'

export type Wrap = {
  name: string
  slides: Slide[]
  error?: string
  profiles?: ProfileWrap[]
  sample?: boolean
  shareUrl?: string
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
  const [retryFrom, setRetryFrom] = useState(0)
  const [pages, setPages] = useState(0)
  const retryTicket = useRef(0)
  useEffect(() => () => void retryTicket.current++, [])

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

  async function addHandle(source: HandleSource, lookup: Lookup, retries = 0) {
    const { name } = source
    const ticket = ++retryTicket.current
    setRetryIn(undefined)
    setPages(0)
    setLookingUp(true)
    setLookupError('')
    // Bound as the lookup starts, so all of one lookup's requests go through the same fetch.
    const send = fetch
    const get = async (url: string, init: RequestInit) => {
      const res = await send(url, init)
      setPages((n) => n + 1)
      return res
    }
    let wait = 0
    try {
      const slides = await lookup.run(year, get)
      history.replaceState(
        history.state,
        '',
        `?${new URLSearchParams({ [source.queryParam]: lookup.handle })}`,
      )
      setHandleWraps((wraps) => new Map(wraps).set(name, { name, slides, shareUrl: location.href }))
      if (slides.length) track('lookup')
    } catch (e) {
      // Two tries by itself in a row at most, so a block that isn't a rate limit can't poll GitHub all day.
      const again = e instanceof RetryLater && retries < 2
      setLookupError(
        errorMessage(e) + (e instanceof RetryLater && !again ? ' Try again later.' : ''),
      )
      if (again) wait = e.seconds
    }
    setLookingUp(false)
    if (!wait) return
    setRetryFrom(wait)
    // Counts down, then runs the same lookup again, unless something newer took the ticket.
    for (; wait > 0; wait--) {
      if (retryTicket.current !== ticket) return
      setRetryIn(wait)
      await new Promise((r) => setTimeout(r, 1000))
    }
    if (retryTicket.current === ticket) void addHandle(source, lookup, retries + 1)
  }

  function cancelRetry() {
    retryTicket.current++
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
    retryFrom,
    pages,
    addFiles,
    addHandle,
    cancelRetry,
    addSample,
  }
}
