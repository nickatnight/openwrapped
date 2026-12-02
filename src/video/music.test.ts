import { expect, test, vi } from 'vitest'

import { composeSoundtrack, sampleRate } from './music'

const duration = 21.4

const peak = (samples: Float32Array) => samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0)
const rms = (samples: Float32Array, from: number, to: number) => {
  const part = samples.subarray(Math.round(from * sampleRate), Math.round(to * sampleRate))
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length)
}

test('the track is stereo at 48 kHz and lasts exactly the video', () => {
  const channels = composeSoundtrack(duration)
  expect(channels).toHaveLength(2)
  for (const c of channels) expect(c.length).toBe(Math.ceil(duration * 48000))
})

test('the track never clips', () => {
  for (const c of composeSoundtrack(duration)) {
    expect(peak(c)).toBeGreaterThan(0.3)
    expect(peak(c)).toBeLessThanOrEqual(0.9)
  }
})

test('no second before the fade-out is silent', () => {
  for (const c of composeSoundtrack(duration))
    for (let s = 0; s + 1 <= duration - 1.5; s++) expect(rms(c, s, s + 1)).toBeGreaterThan(0.02)
})

test('two fresh builds of the same length give the same samples', async () => {
  const fresh = async () => {
    vi.resetModules()
    return (await import('./music')).composeSoundtrack(duration)
  }
  const [a, b] = [await fresh(), await fresh()]
  const same = a.every((c, ch) => c.length === b[ch]?.length && c.every((s, i) => s === b[ch]?.[i]))
  expect(same).toBe(true)
})

test('the groove plays straight through: after the first 8 s it repeats every 8 s', () => {
  const fourBars = 8 * sampleRate
  for (const c of composeSoundtrack(duration)) {
    let worst = 0
    for (let i = fourBars; i + fourBars < c.length; i++)
      worst = Math.max(worst, Math.abs((c[i] ?? 0) - (c[i + fourBars] ?? 0)))
    expect(worst).toBeLessThan(1e-6)
  }
})
