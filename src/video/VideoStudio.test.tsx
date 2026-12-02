// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { Slide } from '../domain'
import { exportMp4 } from './encode'
import { composeSoundtrack, sampleRate } from './music'
import type { BeatReply, BeatRequest } from './soundtrack.worker'
import { buildScenes, totalDuration } from './timeline'
import { downloadName, VideoStudio } from './VideoStudio'

vi.mock('./encode', () => ({ exportMp4: vi.fn() }))

test('a download is named for the vendor and year', () => {
  expect(downloadName('Netflix', 2026)).toBe('netflix-2026-wrapped')
})

test("a profile's download adds the profile, lowercased, with other characters as one dash", () => {
  expect(downloadName('Netflix · Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix\u00a0· Sam', 2026)).toBe('netflix-sam-2026-wrapped')
  expect(downloadName('Netflix · Mary Jo (kids)', 2026)).toBe('netflix-mary-jo-kids-2026-wrapped')
  expect(downloadName('Netflix · Zoë', 2026)).toBe('netflix-zo-2026-wrapped')
})

class StubAudioBuffer {
  readonly channels: Float32Array[] = []
  constructor(readonly options: AudioBufferOptions) {}
  copyToChannel(source: Float32Array, channel: number) {
    this.channels[channel] = source.slice()
  }
}
const uploaded = new StubAudioBuffer({ length: 1, sampleRate: 48000 })

let workers: StubWorker[] = []
class StubWorker extends EventTarget {
  static holdReplies = false
  readonly requests: BeatRequest[] = []
  constructor() {
    super()
    workers.push(this)
  }
  postMessage(request: BeatRequest) {
    this.requests.push(request)
    if (!StubWorker.holdReplies) setTimeout(() => this.reply(request))
  }
  reply(request: BeatRequest) {
    const data: BeatReply = {
      id: request.id,
      channels: composeSoundtrack(request.scenes),
      sampleRate,
    }
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
  terminate() {}
}

beforeEach(() => {
  vi.stubGlobal('AudioBuffer', StubAudioBuffer)
  vi.stubGlobal('AudioEncoder', class {})
  vi.stubGlobal('Worker', StubWorker)
  workers = []
  StubWorker.holdReplies = false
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

async function exportedAudio() {
  vi.mocked(exportMp4).mockClear()
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Export MP4' })
  await waitFor(() => expect(button.disabled).toBe(false))
  fireEvent.click(button)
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
  expect(beat).toMatchObject({
    options: { numberOfChannels: 2, sampleRate: 48000, length: Math.ceil(duration * 48000) },
    channels: [expect.any(Float32Array), expect.any(Float32Array)],
  })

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

test('without an audio encoder the default beat exports silent, but an uploaded file is still sent', async () => {
  vi.stubGlobal('AudioEncoder', undefined)
  render(<VideoStudio vendor="Uber" year={2026} slides={slides} textAlternativeId="stats" />)

  expect(await exportedAudio()).toBeNull()

  fireEvent.change(screen.getByLabelText(/^Soundtrack/), {
    target: { files: [new File(['ID3'], 'song.mp3', { type: 'audio/mpeg' })] },
  })
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(await exportedAudio()).toBe(uploaded)
})

test('the beat is made in a worker: Export waits for it, and a reply for replaced scenes is dropped', async () => {
  StubWorker.holdReplies = true
  const studio = (s: Slide[]) => (
    <VideoStudio vendor="Uber" year={2026} slides={s} textAlternativeId="stats" />
  )
  const { rerender } = render(studio(slides))
  const exportButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Export MP4' })
  expect(exportButton.disabled).toBe(true)

  const longer: Slide[] = [...slides, { kind: 'stat', title: 'Trips', value: 3 }]
  rerender(studio(longer))
  const [worker] = workers
  const [first, second] = worker?.requests ?? []
  if (!worker || !first || !second) throw new Error('expected two requests to one worker')

  act(() => worker.reply(first))
  expect(exportButton.disabled).toBe(true)
  act(() => worker.reply(second))
  expect(await exportedAudio()).toMatchObject({
    options: { length: Math.ceil(totalDuration(buildScenes('Uber', 2026, longer)) * 48000) },
  })
})
