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

const eighthNote = 0.25
const outroStart = scenes.at(-1)?.start ?? 0
const cardChanges = scenes.slice(1)

test('a hit marks every card change, on the beat or off it', () => {
  expect((outroStart / eighthNote) % 1).not.toBe(0)
  const [left, right] = composeSoundtrack(scenes)
  for (const { start } of cardChanges)
    for (const c of [left, right])
      expect(rms(c, start, start + 0.05)).toBeGreaterThan(2 * rms(c, start - 0.05, start))
})
