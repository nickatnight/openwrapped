import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { playAudio } from './audio'
import { composeSoundtrack, sampleRate } from './music'
import type { Scenes } from './timeline'

type Audio = { name: string; buffer: AudioBuffer }

/** The generated track, or null in a browser without Web Audio. */
function defaultBeat(scenes: Scenes): Audio | null {
  if (typeof AudioBuffer !== 'function') return null
  const channels = composeSoundtrack(scenes)
  const buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: 2, sampleRate })
  channels.forEach((samples, channel) => {
    buffer.copyToChannel(samples, channel)
  })
  return { name: 'Default beat', buffer }
}

export function useSoundtrack(setError: (message: string) => void, scenes: Scenes) {
  const ctx = useRef<AudioContext | null>(null)
  const beat = useMemo(() => defaultBeat(scenes), [scenes])
  const [picked, setPicked] = useState<Audio | 'default' | null>('default')
  const audio = picked === 'default' ? beat : picked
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
      setPicked({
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

  return {
    audio,
    /** Whether "Use default beat" has something to bring back. */
    canPickDefault: beat !== null && picked !== 'default',
    load,
    remove: () => setPicked(null),
    pickDefault: () => setPicked('default'),
    play,
  }
}
