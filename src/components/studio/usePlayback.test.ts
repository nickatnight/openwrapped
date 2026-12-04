// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Render } from '@/lib/video/render'

import { usePlayback } from './usePlayback'

vi.mock('@/lib/video/fonts', () => ({ loadFonts: () => Promise.resolve() }))

afterEach(() => {
  vi.useRealTimers()
})

test('a shorter video, as when another profile is picked, starts from its poster frame', async () => {
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame'] })
  const drawn: number[] = []
  const recorder = (): Render => (_ctx, t) => {
    drawn.push(t)
  }
  const { result, rerender } = renderHook(
    ({ render, duration }) => usePlayback(render, duration, null, { posterTime: 1, fontText: '' }),
    { initialProps: { render: recorder(), duration: 20 } },
  )
  Object.assign(result.current.canvas, { current: { getContext: () => ({}) } })

  act(() => result.current.toggle())
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  act(() => result.current.pause())
  await waitFor(() => expect(drawn.at(-1)).toBeGreaterThan(14))

  rerender({ render: recorder(), duration: 10 })
  await waitFor(() => expect(drawn.at(-1)).toBe(1))
})

test('a shorter video picked during playback keeps playing from its start', async () => {
  vi.useFakeTimers({ toFake: ['performance', 'requestAnimationFrame'] })
  const drawn: number[] = []
  const recorder = (): Render => (_ctx, t) => {
    drawn.push(t)
  }
  const { result, rerender } = renderHook(
    ({ render, duration }) => usePlayback(render, duration, null, { posterTime: 1, fontText: '' }),
    { initialProps: { render: recorder(), duration: 20 } },
  )
  Object.assign(result.current.canvas, { current: { getContext: () => ({}) } })

  act(() => result.current.toggle())
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  rerender({ render: recorder(), duration: 10 })
  await act(() => vi.advanceTimersByTimeAsync(2_000))
  expect(result.current.playing).toBe(true)
  expect(drawn.at(-1)).toBeGreaterThan(1.5)
  expect(drawn.at(-1)).toBeLessThan(2.5)
})
