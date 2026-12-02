import { type Scenes, totalDuration } from './timeline'

export const sampleRate = 48000
const beat = 0.5 // 120 BPM
const bar = 4 * beat
const peakLevel = 0.6

// I–V–vi–IV in C major, one chord a bar, voiced close so the pad barely moves between them.
const progression = [
  { root: 36, chord: [60, 64, 67] },
  { root: 43, chord: [59, 62, 67] },
  { root: 45, chord: [57, 60, 64] },
  { root: 41, chord: [57, 60, 65] },
] as const

type Stereo = [Float32Array, Float32Array]
type Voice = (t: number, i: number) => number

const tau = 2 * Math.PI
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Adds a voice from `at` for `length` seconds, panned from -1 (left) to 1 (right). */
function place(out: Stereo, at: number, length: number, pan: number, voice: Voice) {
  const [l, r] = out
  const from = Math.round(at * sampleRate)
  const to = Math.min(l.length, from + Math.round(length * sampleRate))
  const left = Math.cos(((pan + 1) * Math.PI) / 4)
  const right = Math.sin(((pan + 1) * Math.PI) / 4)
  for (let i = Math.max(0, from); i < to; i++) {
    const v = voice((i - from) / sampleRate, i)
    l[i] = (l[i] ?? 0) + v * left
    r[i] = (r[i] ?? 0) + v * right
  }
}

/** White noise from a seeded PRNG (mulberry32), so the same track comes out every time. */
function noise(length: number, seed: number) {
  const out = new Float32Array(length)
  let a = seed
  for (let i = 0; i < length; i++) {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    out[i] = ((t ^ (t >>> 14)) >>> 0) / 2 ** 31 - 1
  }
  return out
}

const tableSize = 2048
/** One cycle built from a few harmonics, so nothing aliases into a buzz. */
function wavetable(harmonics: number[]) {
  const table = new Float32Array(tableSize + 1)
  for (let i = 0; i <= tableSize; i++)
    table[i] = harmonics.reduce((s, a, n) => s + a * Math.sin((tau * (n + 1) * i) / tableSize), 0)
  return table
}
function read(table: Float32Array, cycles: number) {
  const p = (cycles - Math.floor(cycles)) * tableSize
  const i = Math.floor(p)
  return (table[i] ?? 0) + ((table[i + 1] ?? 0) - (table[i] ?? 0)) * (p - i)
}
const padWave = wavetable([1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.12, 0.1])
const pluckWave = wavetable([1, 0.35, 0.12, 0.05])

/** RBJ biquad lowpass, in place. */
function lowpass(x: Float32Array, cutoff: number, q = Math.SQRT1_2) {
  const w = (tau * cutoff) / sampleRate
  const alpha = Math.sin(w) / (2 * q)
  const cos = Math.cos(w)
  const a0 = 1 + alpha
  const b0 = (1 - cos) / 2 / a0
  const b1 = (1 - cos) / a0
  const a1 = (-2 * cos) / a0
  const a2 = (1 - alpha) / a0
  let x1 = 0
  let x2 = 0
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i] ?? 0
    const y0 = b0 * x0 + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = x0
    y2 = y1
    y1 = y0
    x[i] = y0
  }
}

/** Linear fade in over `attack` and out over `release`, both in seconds. */
const fade = (t: number, length: number, attack: number, release: number) =>
  Math.max(0, Math.min(1, t / attack, (length - t) / release))

const kick: Voice = (t) =>
  0.5 *
  Math.min(1, t / 0.003) *
  Math.exp(-t * 7) *
  Math.sin(tau * (45 * t + 2.2 * (1 - Math.exp(-t * 35))))

const hat =
  (n: Float32Array): Voice =>
  (t, i) =>
    0.08 * Math.exp(-t * 50) * ((n[i] ?? 0) - (n[i - 1] ?? 0))

const bassNote = (midi: number, length: number): Voice => {
  const f = hz(midi)
  return (t) =>
    0.3 *
    fade(t, length, 0.008, 0.04) *
    (0.6 + 0.4 * Math.exp(-t * 8)) *
    Math.tanh(1.5 * (Math.sin(tau * f * t) + 0.25 * Math.sin(2 * tau * f * t)))
}

const pluck = (midi: number): Voice => {
  const f = hz(midi)
  return (t) => 0.07 * Math.min(1, t / 0.004) * Math.exp(-t * 9) * read(pluckWave, f * t)
}

const padNote = (midi: number, cents: number, offset: number, length: number): Voice => {
  const f = hz(midi) * 2 ** (cents / 1200)
  return (t) => 0.045 * fade(t, length, 0.3, 0.5) * read(padWave, f * t + offset)
}

/** The pad dips after each kick, the usual pop pump. */
function duck(pad: Float32Array) {
  for (let i = 0; i < pad.length; i++) {
    const sinceKick = (i / sampleRate) % beat
    pad[i] = (pad[i] ?? 0) * (1 - 0.3 * Math.exp(-sinceKick * 8))
  }
}

const loopLength = progression.length * bar
const ring = 0.5

/** One pass of the progression, plus what rings past its end into the next pass. */
function groove(): Stereo {
  const length = Math.round((loopLength + ring) * sampleRate)
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  const pad: Stereo = [new Float32Array(length), new Float32Array(length)]
  const n = noise(length, 0x5eed)

  progression.forEach(({ root, chord }, b) => {
    const start = b * bar
    chord.forEach((midi, v) => {
      place(pad, start, bar + ring, -0.6, padNote(midi, -7, v / 3, bar + ring))
      place(pad, start, bar + ring, 0.6, padNote(midi, 7, v / 5, bar + ring))
    })
    for (let e = 0; e < 8; e++) {
      const at = start + (e * beat) / 2
      if (e % 2 === 0) place(out, at, 0.4, 0, kick)
      else {
        place(out, at, 0.05, 0.2, hat(n))
        place(out, at, 0.22, 0, bassNote(root, 0.22))
      }
      const tone = chord[[0, 1, 2, 1][e % 4] ?? 0] ?? chord[0]
      place(out, at, 0.45, e % 2 ? 0.35 : -0.35, pluck(tone + 12))
    }
  })

  out.forEach((c, ch) => {
    const p = pad[ch] ?? c
    lowpass(p, 1600)
    duck(p)
    for (let i = 0; i < length; i++) c[i] = (c[i] ?? 0) + (p[i] ?? 0)
  })
  return out
}

/** Repeats the loop to `length` samples, each pass's ring adding into the next. */
function tile(loop: Float32Array, length: number) {
  const out = new Float32Array(length)
  const step = loopLength * sampleRate
  for (let at = 0; at < length; at += step)
    for (let j = 0; j < loop.length && at + j < length; j++)
      out[at + j] = (out[at + j] ?? 0) + (loop[j] ?? 0)
  return out
}

// The loop doesn't depend on the scenes, so a page builds it once.
let loop: Stereo | undefined

export function composeSoundtrack(scenes: Scenes): Stereo {
  const length = Math.ceil(totalDuration(scenes) * sampleRate)
  loop ??= groove()
  const [left, right] = loop
  const out: Stereo = [tile(left, length), tile(right, length)]

  let peak = 0
  for (const c of out) for (const s of c) peak = Math.max(peak, Math.abs(s))
  for (const c of out) for (let i = 0; i < length; i++) c[i] = ((c[i] ?? 0) * peakLevel) / peak
  return out
}
