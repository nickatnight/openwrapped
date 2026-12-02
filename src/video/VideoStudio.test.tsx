// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { Slide } from '../domain'
import { exportMp4 } from './encode'
import { buildScenes, totalDuration } from './timeline'
import { downloadName, VideoStudio } from './VideoStudio'

vi.mock('./encode', () => ({ exportMp4: vi.fn() }))

test('a download is named for the vendor and year', () => {
  expect(downloadName('Netflix', 2026)).toBe('netflix-2026-wrapped')
})

test("a profile's download adds the profile, lowercased, with other characters as one dash", () => {
  expect(downloadName('Netflix · Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix · Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix · Mary Jo (kids)', 2026)).toBe('netflix-mary-jo-kids-2026-wrapped')
  expect(downloadName('Netflix · Zoë', 2026)).toBe('netflix-zo-2026-wrapped')
})

/** jsdom has no Web Audio: a buffer that keeps what is copied into it. */
class StubAudioBuffer {
  readonly channels: Float32Array[] = []
  constructor(readonly options: AudioBufferOptions) {}
  copyToChannel(source: Float32Array, channel: number) {
    this.channels[channel] = source.slice()
  }
}
const uploaded = new StubAudioBuffer({ length: 1, sampleRate: 48000 })

beforeEach(() => {
  vi.stubGlobal('AudioBuffer', StubAudioBuffer)
  vi.stubGlobal(
    'AudioContext',
    class {
      decodeAudioData = () => Promise.resolve(uploaded)
      close = () => Promise.resolve()
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.mocked(exportMp4).mockRejectedValue(new Error('not encoding in jsdom'))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const slides: Slide[] = [
  { kind: 'stat', title: 'Rides', value: 110 },
  { kind: 'ranking', title: 'Top cities', unit: 'rides', items: [{ label: 'A', count: 2 }] },
]
const duration = totalDuration(buildScenes('Uber', 2026, slides))

/** Clicks Export MP4 and returns the soundtrack the encoder was handed. */
async function exportedAudio() {
  vi.mocked(exportMp4).mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Export MP4' }))
  await waitFor(() => expect(exportMp4).toHaveBeenCalledOnce())
  await screen.findByRole('button', { name: 'Export MP4' })
  return vi.mocked(exportMp4).mock.lastCall?.[0].audio
}

test('the default beat is the soundtrack until it is removed, and comes back on request', async () => {
  render(<VideoStudio vendor="Uber" year={2026} slides={slides} textAlternativeId="stats" />)

  expect(screen.getByRole('button', { name: 'Remove Default beat' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
  const beat = await exportedAudio()
  expect(beat).toBeInstanceOf(StubAudioBuffer)
  expect((beat as unknown as StubAudioBuffer).options).toMatchObject({
    numberOfChannels: 2,
    sampleRate: 48000,
    length: Math.ceil(duration * 48000),
  })
  expect((beat as unknown as StubAudioBuffer).channels).toHaveLength(2)

  fireEvent.click(screen.getByRole('button', { name: 'Remove Default beat' }))
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
  expect(await exportedAudio()).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Use default beat' }))
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
  expect(await exportedAudio()).toBe(beat)
})

test('an uploaded file replaces the default beat, which can be brought back', async () => {
  render(<VideoStudio vendor="Uber" year={2026} slides={slides} textAlternativeId="stats" />)

  fireEvent.change(screen.getByLabelText(/^Soundtrack/), {
    target: { files: [new File(['ID3'], 'song.mp3', { type: 'audio/mpeg' })] },
  })
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(await exportedAudio()).toBe(uploaded)

  fireEvent.click(screen.getByRole('button', { name: 'Use default beat' }))
  await screen.findByRole('button', { name: 'Remove Default beat' })
  expect(await exportedAudio()).toBeInstanceOf(StubAudioBuffer)
})
