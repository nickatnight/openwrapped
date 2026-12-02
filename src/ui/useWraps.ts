import { useMemo, useState } from 'react'

import type { Slide, Vendor } from '../domain'
import { errorMessage } from '../errorMessage'
import { type Loaded, load } from '../ingest/load'
import { fetchGithub, type Handle } from '../vendors/github'

export type Wrap = { name: string; slides: Slide[]; error?: string }

// The how-to guides quote this sentence in their troubleshooting.
export const unsupportedFile = "Didn't find a supported export in that file."

export function useWraps(vendors: Vendor[], year: number) {
  const [loaded, setLoaded] = useState<Loaded[]>([])
  const [github, setGithub] = useState<Wrap>()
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

  async function addHandle(handle: Handle) {
    setLookingUp(true)
    setLookupError('')
    try {
      setGithub({ name: 'GitHub', slides: await fetchGithub(handle, year, fetch) })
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
  const wraps = useMemo(() => (github ? [...fileWraps, github] : fileWraps), [fileWraps, github])

  return { wraps, fileError, lookupError, busy, lookingUp, addFiles, addHandle }
}
