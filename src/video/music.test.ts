import { expect, test, vi } from 'vitest'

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

test('two fresh builds of the same scenes give the same samples', async () => {
  const fresh = async () => {
    vi.resetModules()
    return (await import('./music')).composeSoundtrack(scenes)
  }
  const [a, b] = [await fresh(), await fresh()]
  const same = a.every((c, ch) => c.length === b[ch]?.length && c.every((s, i) => s === b[ch]?.[i]))
  expect(same).toBe(true)
})

test('the groove plays straight through: after the first 8 s it repeats every 8 s, card changes or not', () => {
  const fourBars = 8 * sampleRate
  expect(scenes.some(({ start }) => start > 8 && start < duration)).toBe(true)
  for (const c of composeSoundtrack(scenes)) {
    let worst = 0
    for (let i = fourBars; i + fourBars < c.length; i++)
      worst = Math.max(worst, Math.abs((c[i] ?? 0) - (c[i + fourBars] ?? 0)))
    expect(worst).toBeLessThan(1e-6)
  }
})
