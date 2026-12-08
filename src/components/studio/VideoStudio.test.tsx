// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, assert, beforeEach, expect, test, vi } from 'vitest'

import { playAudio } from '@/lib/video/audio'
import { exportMp4 } from '@/lib/video/encode'
import { composeSoundtrack, sampleRate } from '@/lib/video/music'
import type { BeatReply, BeatRequest } from '@/lib/video/soundtrack.worker'
import { buildScenes, totalDuration } from '@/lib/video/timeline'
import type { Slide } from '@/types/domain'

import { downloadName, VideoStudio } from './VideoStudio'

vi.mock('@/lib/video/encode', () => ({ exportMp4: vi.fn() }))
vi.mock('@/lib/video/audio', () => ({ playAudio: vi.fn() }))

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
      channels: composeSoundtrack(request.duration),
      sampleRate,
    }
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
  terminated = false
  terminate() {
    this.terminated = true
  }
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
  vi.mocked(playAudio)
    .mockReset()
    .mockReturnValue({ stop: () => {} } as unknown as AudioBufferSourceNode)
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
const duration = totalDuration(buildScenes('Lyft', 2026, slides))
const composed = composeSoundtrack(duration)
function expectTheBeat(audio: unknown) {
  assert(audio instanceof StubAudioBuffer, 'expected the generated beat')
  expect(audio.options).toMatchObject({ numberOfChannels: 2, sampleRate: 48000 })
  expect(audio.options.length).toBe(Math.ceil(duration * 48000))
  const same = composed.every((c, ch) => {
    const got = audio.channels[ch]
    return got?.length === c.length && c.every((v, i) => v === got[i])
  })
  expect(same).toBe(true)
}
const studio = (s = slides) => (
  <main>
    <p id="stats">Rides: 110</p>
    <VideoStudio vendor="Lyft" year={2026} slides={s} textAlternativeId="stats" />
  </main>
)
const exportReady = () =>
  waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Export MP4' }).disabled).toBe(
      false,
    ),
  )
const upload = (name: string) =>
  fireEvent.change(screen.getByLabelText('Choose audio'), {
    target: { files: [new File(['ID3'], name, { type: 'audio/mpeg' })] },
  })
const violations = async () =>
  (await axe.run(document.body)).violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  )

async function exportedAudio() {
  vi.mocked(exportMp4).mockClear()
  await exportReady()
  fireEvent.click(screen.getByRole('button', { name: 'Export MP4' }))
  await waitFor(() => expect(exportMp4).toHaveBeenCalledOnce())
  await screen.findByRole('button', { name: 'Export MP4' })
  return vi.mocked(exportMp4).mock.lastCall?.[0].audio
}

test('the default beat is the soundtrack until it is removed, and comes back on request', async () => {
  render(studio())

  expect(screen.getByRole('button', { name: 'Remove Default beat' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
  const beat = await exportedAudio()
  expectTheBeat(beat)

  fireEvent.click(screen.getByRole('button', { name: 'Remove Default beat' }))
  expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull()
  expect(await exportedAudio()).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Use default beat' }))
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
  expect(await exportedAudio()).toBe(beat)
})

test('an uploaded file replaces the default beat, which can be brought back', async () => {
  render(studio())

  upload('song.mp3')
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(await exportedAudio()).toBe(uploaded)

  fireEvent.click(screen.getByRole('button', { name: 'Use default beat' }))
  await screen.findByRole('button', { name: 'Remove Default beat' })
  const restored = await exportedAudio()
  expect(restored).not.toBe(uploaded)
  expectTheBeat(restored)
})

test('a file that fails to decode shows an error and keeps the default beat', async () => {
  vi.stubGlobal(
    'AudioContext',
    class {
      decodeAudioData = () => Promise.reject(new Error('not audio'))
      close = () => Promise.resolve()
    },
  )
  render(studio())

  upload('notes.txt')
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Couldn't read notes.txt as audio. Try another audio file.",
  )
  expect(screen.getByRole('button', { name: 'Remove Default beat' })).toBeTruthy()
  expectTheBeat(await exportedAudio())
})

test('the soundtrack controls have no axe violations with the default beat and after Remove', async () => {
  render(studio())
  await screen.findByRole('button', { name: 'Remove Default beat' })
  expect(await violations()).toEqual([])

  fireEvent.click(screen.getByRole('button', { name: 'Remove Default beat' }))
  await screen.findByRole('button', { name: 'Use default beat' })
  expect(await violations()).toEqual([])
})

test('without an audio encoder the default beat exports silent, but an uploaded file is still sent', async () => {
  vi.stubGlobal('AudioEncoder', undefined)
  render(studio())

  expect(await exportedAudio()).toBeNull()

  upload('song.mp3')
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(await exportedAudio()).toBe(uploaded)
})

test('the beat is made in a worker: Export waits for it, and a reply for an old length is dropped', async () => {
  StubWorker.holdReplies = true
  const studio = (s: Slide[]) => (
    <VideoStudio vendor="Lyft" year={2026} slides={s} textAlternativeId="stats" />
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
    options: { length: Math.ceil(totalDuration(buildScenes('Lyft', 2026, longer)) * 48000) },
  })
})

test('the soundtrack line says what plays, and focus stays on a soundtrack button', async () => {
  render(studio())
  const status = screen.getByRole('status')
  const focusAndClick = (name: string) => {
    const button = screen.getByRole('button', { name })
    button.focus()
    fireEvent.click(button)
  }
  expect(status.textContent).toBe('Default beat')

  focusAndClick('Remove Default beat')
  expect(status.textContent).toBe('None. The video is silent.')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Use default beat' }))

  focusAndClick('Use default beat')
  expect(status.textContent).toBe('Default beat')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Default beat' }))

  upload('song.mp3')
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(status.textContent).toBe('song.mp3')
  focusAndClick('Use default beat')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Default beat' }))
})

test('switching to other slides after the beat is ready exports a beat for the new slides', async () => {
  const { rerender } = render(studio())
  expectTheBeat(await exportedAudio())

  const longer: Slide[] = [...slides, { kind: 'stat', title: 'Trips', value: 3 }]
  rerender(studio(longer))
  expect(await exportedAudio()).toMatchObject({
    options: { length: Math.ceil(totalDuration(buildScenes('Lyft', 2026, longer)) * 48000) },
  })
})

test('a worker that fails leaves a silent studio that can still export', async () => {
  StubWorker.holdReplies = true
  render(studio())
  act(() => {
    workers[0]?.dispatchEvent(new Event('error'))
  })

  expect(screen.getByRole('status').textContent).toBe('None. The video is silent.')
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
  expect(await exportedAudio()).toBeNull()

  upload('song.mp3')
  await screen.findByRole('button', { name: 'Remove song.mp3' })
  expect(screen.queryByRole('button', { name: 'Use default beat' })).toBeNull()
})

test('Play plays the default beat, resuming a suspended context, and plays nothing after Remove', async () => {
  const resume = vi.fn(() => Promise.resolve())
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'suspended'
      resume = resume
      close = () => Promise.resolve()
    },
  )
  render(studio())
  await exportReady()

  fireEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(playAudio).toHaveBeenCalledOnce()
  const [, buffer, from, length] = vi.mocked(playAudio).mock.lastCall ?? []
  expectTheBeat(buffer)
  expect([from, length]).toEqual([0, duration])
  expect(resume).toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remove Default beat' }))
  vi.mocked(playAudio).mockClear()
  fireEvent.click(screen.getByRole('button', { name: 'Play' }))
  expect(playAudio).not.toHaveBeenCalled()
})

test('closing the studio stops its worker', async () => {
  const { unmount } = render(studio())
  await exportReady()
  unmount()
  expect(workers.map((w) => w.terminated)).toEqual([true])
})

test('the soundtrack group is described by what plays', async () => {
  render(studio())
  expect(
    screen.getByRole('group', { name: 'Soundtrack', description: 'Default beat' }),
  ).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Remove Default beat' }))
  expect(
    screen.getByRole('group', { name: 'Soundtrack', description: 'None. The video is silent.' }),
  ).toBeTruthy()
})

test('a saved MP4 sends one save event, by name alone, and a failed export sends none', async () => {
  const sent = vi.fn()
  vi.stubGlobal('umami', { track: sent })
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL = () => 'blob:wrap'
      static override revokeObjectURL = () => {}
    },
  )
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(studio())
  await exportedAudio()
  expect(sent).not.toHaveBeenCalled()

  vi.mocked(exportMp4).mockResolvedValue(new Blob(['mp4']))
  await exportedAudio()
  expect(sent.mock.calls).toEqual([['save']])
})

const ua = (value: string) =>
  Object.defineProperty(navigator, 'userAgent', { value, configurable: true })

test('inside an app’s own browser, the studio says saving may not work and where to open the page', () => {
  const was = navigator.userAgent
  try {
    ua(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101',
    )
    render(studio())
    const hint = screen.getByText(
      `Saving may not work inside this app. Open ${location.host} in Safari or Chrome to save your video.`,
    )
    // Read before the save buttons, not after a save fails.
    expect(
      hint.compareDocumentPosition(screen.getByRole('button', { name: 'Export MP4' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    cleanup()
    ua(was)
    render(studio())
    expect(screen.queryByText(/Saving may not work/)).toBeNull()
  } finally {
    ua(was)
  }
})

const shareUrl = 'https://openwrapped.com/?github=octocat'
const sharedStudio = () => (
  <main>
    <p id="stats">Commits: 3</p>
    <VideoStudio
      vendor="GitHub"
      year={2026}
      slides={slides}
      textAlternativeId="stats"
      shareUrl={shareUrl}
    />
  </main>
)
const clipboard = (value: unknown) =>
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true })

test('a wrap without a link, such as a file or a sample, offers no Copy link', () => {
  render(studio())
  expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
})

test("Copy link sits beside Export MP4, copies the wrap's link and says it did", async () => {
  const writeText = vi.fn(() => Promise.resolve())
  clipboard({ writeText })
  try {
    render(sharedStudio())
    const copy = screen.getByRole('button', { name: 'Copy link' })
    expect(copy.parentElement).toBe(
      screen.getByRole('button', { name: 'Export MP4' }).parentElement,
    )
    fireEvent.click(copy)
    expect(await screen.findByText('Link copied', { selector: '[role="status"]' })).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(shareUrl)
    expect(await violations()).toEqual([])
  } finally {
    clipboard(undefined)
  }
})

test.each([
  ['refuses', { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) }],
  ['is missing, as on a page without https', undefined],
])('a clipboard that %s shows the link to copy by hand', async (_, value) => {
  clipboard(value)
  try {
    render(sharedStudio())
    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      "Couldn't copy the link. Copy it from here:",
    )
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Link to this wrap' })
    expect(field.value).toBe(shareUrl)
    expect(field.readOnly).toBe(true)
    fireEvent.focus(field)
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, shareUrl.length])
    expect(screen.queryByText('Link copied', { selector: '[role="status"]' })).toBeNull()
  } finally {
    clipboard(undefined)
  }
})

test('Link copied goes back to Copy link after two seconds, and a second copy says so again', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout'] })
  const writeText = vi.fn(() => Promise.resolve())
  clipboard({ writeText })
  try {
    render(sharedStudio())
    const copy = screen.getByRole('button', { name: 'Copy link' })
    const announced = () => screen.queryByText('Link copied', { selector: '[role="status"]' })
    fireEvent.click(copy)
    await waitFor(() => expect(announced()).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Link copied' })).toBe(copy)
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(announced()).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBe(copy)
    fireEvent.click(copy)
    await waitFor(() => expect(announced()).toBeTruthy())
    expect(writeText).toHaveBeenCalledTimes(2)
  } finally {
    clipboard(undefined)
    vi.useRealTimers()
  }
})
