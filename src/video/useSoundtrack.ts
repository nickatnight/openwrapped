import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { playAudio } from './audio'

export function useSoundtrack(setError: (message: string) => void) {
  const ctx = useRef<AudioContext | null>(null)
  const [audio, setAudio] = useState<{ name: string; buffer: AudioBuffer } | null>(null)
  const context = useCallback(() => (ctx.current ??= new AudioContext()), [])

  useEffect(
    () => () => {
      void ctx.current?.close()
      ctx.current = null
    },
    [],
  )

  async function load(file?: File) {
    if (!file) return
    setError('')
    try {
      setAudio({
        name: file.name,
        buffer: await context().decodeAudioData(await file.arrayBuffer()),
      })
    } catch {
      setError(`Couldn't read ${file.name} as audio.`)
    }
  }

  const play = useMemo(
    () =>
      audio
        ? (from: number, duration: number) => playAudio(context(), audio.buffer, from, duration)
        : null,
    [audio, context],
  )

  return { audio, load, remove: () => setAudio(null), play }
}
