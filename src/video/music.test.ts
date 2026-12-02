import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { composeSoundtrack, sampleRate } from './music'
import { buildScenes, totalDuration } from './timeline'

const slides: Slide[] = [
  { kind: 'stat', title: 'Rides', value: 110, lead: "Let's count your rides." },
  { kind: 'stat', title: 'Busiest day', value: 'Sunday', funFact: true },
  {
    kind: 'ranking',
    title: 'Top cities',
    unit: 'rides',
    items: ['A', 'B', 'C'].map((label) => ({ label, count: 1 })),
    lead: 'Where to?',
  },
]
// A three-item ranking and its lead last 4.4 s, so the outro starts off the beat, at 16.4 s.
const scenes = buildScenes('Uber', 2026, slides)
const duration = totalDuration(scenes)

const peak = (samples: Float32Array) => samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0)
const rms = (samples: Float32Array, from: number, to: number) => {
  const part = samples.subarray(Math.round(from * sampleRate), Math.round(to * sampleRate))
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length)
}

test('the track is stereo at 48 kHz and lasts exactly the video', () => {
  const channels = composeSoundtrack(scenes)
  expect(channels).toHaveLength(2)
  for (const c of channels) expect(c.length).toBe(Math.ceil(duration * 48000))
})

test('the track never clips', () => {
  for (const c of composeSoundtrack(scenes)) {
    expect(peak(c)).toBeGreaterThan(0.3)
    expect(peak(c)).toBeLessThanOrEqual(0.9)
  }
})

test('no second before the fade-out is silent', () => {
  for (const c of composeSoundtrack(scenes))
    for (let s = 0; s + 1 <= duration - 1.5; s++) expect(rms(c, s, s + 1)).toBeGreaterThan(0.02)
})

test('the same scenes give the same samples', () => {
  expect(composeSoundtrack(scenes)).toEqual(composeSoundtrack(scenes))
})

test('a hit marks every card change, on the beat or off it', () => {
  expect(scenes.map((s) => s.start)).toContain(16.4)
  const [left, right] = composeSoundtrack(scenes)
  // The intro's hit starts the track, with nothing before it to compare.
  for (const { start } of scenes.slice(1))
    for (const c of [left, right])
      expect(rms(c, start, start + 0.05)).toBeGreaterThan(2 * rms(c, start - 0.05, start))
})
