import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { playAudio } from './audio'
import type { BeatReply, BeatRequest } from './soundtrack.worker'
import type { Scenes } from './timeline'

type Audio = { name: string; buffer: AudioBuffer }

const defaultBeatName = 'Default beat'
const canMakeBeat = () => typeof AudioBuffer === 'function' && typeof Worker === 'function'

function useDefaultBeat(scenes: Scenes, wanted: boolean) {
  const worker = useRef<Worker | null>(null)
  const lastRequest = useRef(0)
  const [beat, setBeat] = useState<{ scenes: Scenes; buffer: AudioBuffer } | null>(null)
  const [failed, setFailed] = useState(false)
  const buffer = beat?.scenes === scenes ? beat.buffer : null

  useEffect(
    () => () => {
      worker.current?.terminate()
      worker.current = null
    },
    [],
  )

  useEffect(() => {
    if (!wanted || buffer || failed || !canMakeBeat()) return
    worker.current ??= new Worker(new URL('./soundtrack.worker.ts', import.meta.url), {
      type: 'module',
    })
    const w = worker.current
    const id = ++lastRequest.current
    const onReply = ({ data }: MessageEvent<BeatReply>) => {
      if (data.id !== id) return
      const [left, right] = data.channels
      if (!left || !right) return setFailed(true)
      const made = new AudioBuffer({
        length: left.length,
        numberOfChannels: 2,
        sampleRate: data.sampleRate,
      })
      made.copyToChannel(left, 0)
      made.copyToChannel(right, 1)
      setBeat({ scenes, buffer: made })
    }
    const onError = () => setFailed(true)
    w.addEventListener('message', onReply)
    w.addEventListener('error', onError)
    w.postMessage({ id, scenes } satisfies BeatRequest)
    return () => {
      w.removeEventListener('message', onReply)
      w.removeEventListener('error', onError)
    }
  }, [scenes, wanted, buffer, failed])

  return { buffer, available: canMakeBeat() && !failed }
}

export function useSoundtrack(setError: (message: string) => void, scenes: Scenes) {
  const ctx = useRef<AudioContext | null>(null)
  const [picked, setPicked] = useState<Audio | 'default' | null>('default')
  const beat = useDefaultBeat(scenes, picked === 'default')
  const selected = picked === 'default' ? (beat.available ? defaultBeatName : null) : picked?.name
  const audio = useMemo(
    () =>
      picked === 'default' ? beat.buffer && { name: defaultBeatName, buffer: beat.buffer } : picked,
    [picked, beat.buffer],
  )
  const context = useCallback(() => {
    ctx.current ??= new AudioContext()
    if (ctx.current.state === 'suspended') void ctx.current.resume()
    return ctx.current
  }, [])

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
    name: selected ?? null,
    loading: picked === 'default' && beat.available && !beat.buffer,
    // The user didn't ask for the default beat, so a browser that can't encode audio exports it silent instead of failing.
    exportAudio:
      picked === 'default' && typeof AudioEncoder === 'undefined' ? null : (audio?.buffer ?? null),
    canPickDefault: beat.available && picked !== 'default',
    load,
    remove: () => setPicked(null),
    pickDefault: () => setPicked('default'),
    play,
  }
}
