import { type Scenes, totalDuration } from './timeline'

export const sampleRate = 48000
const beat = 0.5 // 120 BPM
const bar = 4 * beat
const peakLevel = 0.75

// I–V–vi–IV in C major, one chord a bar, voiced close so the pad barely moves between them.
const progression = [
  { root: 36, chord: [60, 64, 67] },
  { root: 43, chord: [59, 62, 67] },
  { root: 45, chord: [57, 60, 64] },
  { root: 41, chord: [57, 60, 65] },
] as const

type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]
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

const boom: Voice = (t) =>
  0.2 *
  Math.min(1, t / 0.003) *
  Math.exp(-t * 6) *
  Math.sin(tau * (50 * t + 1.5 * (1 - Math.exp(-t * 25))))

/** Marks a card change: a low thump, a soft crash and the chord up high. */
function hit(chord: readonly number[]): Stereo {
  const length = 1.2 * sampleRate
  // The crash is noise with its low end cut and its harsh top lowpassed.
  const n = noise(length + 1, 0xc4a5)
  const crash = n.subarray(1).map((s, i) => s - (n[i] ?? 0))
  lowpass(crash, 7000)
  const ring: Voice = (t, i) => 0.1 * Math.min(1, t / 0.002) * Math.exp(-t * 3.5) * (crash[i] ?? 0)
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  place(out, 0, 0.6, 0, boom)
  place(out, 0, 1.2, 0, ring)
  chord.forEach((midi, v) => {
    place(out, 0, 0.6, (v - 1) * 0.5, pluck(midi + 24))
  })
  return out
}

/** Pulls the groove down just before a card change, so its hit lands in a gap. */
function gap(out: Stereo, at: number) {
  const from = at - 0.15
  const to = at + 0.005
  for (const c of out)
    for (let i = Math.max(0, Math.round(from * sampleRate)); i < to * sampleRate; i++)
      c[i] = (c[i] ?? 0) * (1 - 0.8 * fade(i / sampleRate - from, to - from, 0.04, 0.005))
}

/** Adds `clip` into `out` from sample `at` on, as far as `out` goes. */
function mix(out: Stereo, clip: Stereo, at: number) {
  for (const ch of [0, 1] as const) {
    const [c, s] = [out[ch], clip[ch]]
    for (let j = 0; j < s.length && at + j < c.length; j++)
      c[at + j] = (c[at + j] ?? 0) + (s[j] ?? 0)
  }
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

  for (const p of pad) {
    lowpass(p, 1600)
    duck(p)
  }
  mix(out, pad, 0)
  return out
}

// Neither the loop nor the hits depend on the scenes, so a page renders them once.
let parts: { loop: Stereo; hits: Stereo[] } | undefined

export function composeSoundtrack(scenes: Scenes): Stereo {
  const length = Math.ceil(totalDuration(scenes) * sampleRate)
  parts ??= { loop: groove(), hits: progression.map(({ chord }) => hit(chord)) }
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  for (let at = 0; at < length; at += loopLength * sampleRate) mix(out, parts.loop, at)
  for (const { start } of scenes) {
    gap(out, start)
    const h = parts.hits[Math.floor(start / bar) % progression.length]
    if (h) mix(out, h, Math.round(start * sampleRate))
  }

  let peak = 0
  for (const c of out) for (const s of c) peak = Math.max(peak, Math.abs(s))
  const gain = peakLevel / peak
  for (const c of out) for (let i = 0; i < length; i++) c[i] = (c[i] ?? 0) * gain
  return out
}
