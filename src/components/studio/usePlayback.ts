import { useCallback, useEffect, useRef, useState } from 'react'

import { loadFonts } from '@/lib/video/fonts'
import type { Render } from '@/lib/video/render'

type PlayAudio = ((from: number, duration: number) => AudioScheduledSourceNode) | null

export function usePlayback(
  render: Render,
  duration: number,
  playAudio: PlayAudio,
  { posterTime, fontText }: { posterTime: number; fontText: string },
) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const time = useRef(0)
  const [playing, setPlaying] = useState(false)

  const draw = useCallback(
    (t: number) => {
      const ctx = canvas.current?.getContext('2d')
      if (ctx) render(ctx, t)
    },
    [render],
  )

  useEffect(() => {
    if (playing) return
    if (time.current >= duration) time.current = 0
    let live = true
    void loadFonts(fontText).then(() => live && draw(time.current || posterTime))
    return () => {
      live = false
    }
  }, [playing, draw, posterTime, fontText, duration])

  useEffect(() => {
    if (!playing) return
    if (time.current >= duration) time.current = 0
    const startedAt = performance.now() - time.current * 1000
    const src = playAudio?.(time.current, duration)
    let raf = 0
    const tick = () => {
      const t = (performance.now() - startedAt) / 1000
      if (t >= duration) {
        time.current = 0
        setPlaying(false)
        return
      }
      time.current = t
      draw(t)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      src?.stop()
    }
  }, [playing, draw, playAudio, duration])

  return { canvas, playing, toggle: () => setPlaying((p) => !p), pause: () => setPlaying(false) }
}
