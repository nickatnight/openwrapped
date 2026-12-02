import { type Scenes, totalDuration } from './timeline'

export const sampleRate = 48000
const bpm = 120
const beat = 60 / bpm
const eighth = beat / 2
const bar = 4 * beat
const arpeggio = [0, 1, 2, 1, 0, 1, 2, 1] as const
const peakLevel = 0.75

const [C, D, E, F, G, A, B] = [0, 2, 4, 5, 7, 9, 11]
const midi = (note: number, octave: number) => note + 12 * (octave + 1)
type Triad = readonly [number, number, number]

const progression: { root: number; chord: Triad }[] = [
  { root: midi(C, 2), chord: [midi(C, 4), midi(E, 4), midi(G, 4)] },
  { root: midi(G, 2), chord: [midi(B, 3), midi(D, 4), midi(G, 4)] },
  { root: midi(A, 2), chord: [midi(A, 3), midi(C, 4), midi(E, 4)] },
  { root: midi(F, 2), chord: [midi(A, 3), midi(C, 4), midi(F, 4)] },
]

type Stereo = [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>]
type Voice = (t: number, i: number) => number
type PanMinus1To1 = number

const tau = 2 * Math.PI
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

function clip(length: number, voice: Voice) {
  const out = new Float32Array(Math.round(length * sampleRate))
  for (let i = 0; i < out.length; i++) out[i] = voice(i / sampleRate, i)
  return out
}

function place(out: Stereo, at: number, pan: PanMinus1To1, sound: Float32Array) {
  const [l, r] = out
  const from = Math.round(at * sampleRate)
  const left = Math.cos(((pan + 1) * Math.PI) / 4)
  const right = Math.sin(((pan + 1) * Math.PI) / 4)
  for (let j = Math.max(0, -from); j < sound.length && from + j < l.length; j++) {
    const v = sound[j] ?? 0
    l[from + j] = (l[from + j] ?? 0) + v * left
    r[from + j] = (r[from + j] ?? 0) + v * right
  }
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

function seededNoise(length: number, seed: number) {
  const random = mulberry32(seed)
  const out = new Float32Array(length)
  for (let i = 0; i < length; i++) out[i] = random() * 2 - 1
  return out
}

function highpass(x: Float32Array) {
  return x.map((s, i) => s - (x[i - 1] ?? 0))
}

const tableSize = 2048
function bandLimitedWavetable(harmonics: number[]) {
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
const padWave = bandLimitedWavetable([1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.12, 0.1])
const pluckWave = bandLimitedWavetable([1, 0.35, 0.12, 0.05])

function lowpassInPlace(x: Float32Array, cutoff: number, q = Math.SQRT1_2) {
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

const fade = (t: number, length: number, attack: number, release: number) =>
  Math.max(0, Math.min(1, t / attack, (length - t) / release))

const kick: Voice = (t) =>
  0.5 *
  Math.min(1, t / 0.003) *
  Math.exp(-t * 7) *
  Math.sin(tau * (45 * t + 2.2 * (1 - Math.exp(-t * 35))))

const hatHiss = highpass(seededNoise(Math.round(0.05 * sampleRate), 0x5eed))
const hat: Voice = (t, i) => 0.08 * Math.exp(-t * 50) * (hatHiss[i] ?? 0)

const bassNote = (note: number, length: number): Voice => {
  const f = hz(note)
  return (t) =>
    0.3 *
    fade(t, length, 0.008, 0.04) *
    (0.6 + 0.4 * Math.exp(-t * 8)) *
    Math.tanh(1.5 * (Math.sin(tau * f * t) + 0.25 * Math.sin(2 * tau * f * t)))
}

const pluck = (note: number): Voice => {
  const f = hz(note)
  return (t) => 0.07 * Math.min(1, t / 0.004) * Math.exp(-t * 9) * read(pluckWave, f * t)
}

const padNote = (note: number, cents: number, offset: number, length: number): Voice => {
  const f = hz(note) * 2 ** (cents / 1200)
  return (t) => 0.045 * fade(t, length, 0.3, 0.5) * read(padWave, f * t + offset)
}

const boom: Voice = (t) =>
  0.2 *
  Math.min(1, t / 0.003) *
  Math.exp(-t * 6) *
  Math.sin(tau * (50 * t + 1.5 * (1 - Math.exp(-t * 25))))

function thumpAndCrash() {
  const hiss = highpass(seededNoise(1.2 * sampleRate + 1, 0xc4a5)).subarray(1)
  lowpassInPlace(hiss, 7000)
  const crash: Voice = (t, i) => 0.1 * Math.min(1, t / 0.002) * Math.exp(-t * 3.5) * (hiss[i] ?? 0)
  return [clip(0.6, boom), clip(1.2, crash)]
}

function cardChangeHit(chord: Triad, impact: Float32Array[]): Stereo {
  const length = 1.2 * sampleRate
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  for (const sound of impact) place(out, 0, 0, sound)
  chord.forEach((note, v) => {
    place(out, 0, (v - 1) * 0.5, clip(0.6, pluck(note + 24)))
  })
  return out
}

function dipBeforeCardChange(out: Stereo, at: number) {
  const from = at - 0.15
  const to = at + 0.005
  for (const c of out)
    for (let i = Math.max(0, Math.round(from * sampleRate)); i < to * sampleRate; i++)
      c[i] = (c[i] ?? 0) * (1 - 0.8 * fade(i / sampleRate - from, to - from, 0.04, 0.005))
}

function mix(out: Stereo, clip: Stereo, atSample: number) {
  for (const ch of [0, 1] as const) {
    const [c, s] = [out[ch], clip[ch]]
    for (let j = 0; j < s.length && atSample + j < c.length; j++)
      c[atSample + j] = (c[atSample + j] ?? 0) + (s[j] ?? 0)
  }
}

function sidechainPump(pad: Float32Array, kickPeriod: number) {
  const pump = clip(kickPeriod, (sinceKick) => 1 - 0.3 * Math.exp(-sinceKick * 8))
  for (let i = 0; i < pad.length; i++) pad[i] = (pad[i] ?? 0) * (pump[i % pump.length] ?? 1)
}

const loopLength = progression.length * bar
const tail = 0.5

function groove(): Stereo {
  const length = Math.round((loopLength + tail) * sampleRate)
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  const pad: Stereo = [new Float32Array(length), new Float32Array(length)]
  const rendered = new Map<string, Float32Array>()
  const once = (key: string, length: number, voice: Voice) => {
    const sound = rendered.get(key) ?? clip(length, voice)
    rendered.set(key, sound)
    return sound
  }
  const padLength = bar + tail

  progression.forEach(({ root, chord }, b) => {
    const start = b * bar
    for (const note of chord) {
      place(pad, start, -0.6, once(`pad ${note} L`, padLength, padNote(note, -7, 0, padLength)))
      place(pad, start, 0.6, once(`pad ${note} R`, padLength, padNote(note, 7, 0.25, padLength)))
    }
    arpeggio.forEach((voice, e) => {
      const at = start + e * eighth
      const onBeat = e % 2 === 0
      if (onBeat) place(out, at, 0, once('kick', 0.4, kick))
      else {
        place(out, at, 0.2, once('hat', 0.05, hat))
        place(out, at, 0, once(`bass ${root}`, 0.22, bassNote(root, 0.22)))
      }
      const note = chord[voice] + 12
      place(out, at, onBeat ? -0.35 : 0.35, once(`pluck ${note}`, 0.45, pluck(note)))
    })
  })

  for (const p of pad) {
    lowpassInPlace(p, 1600)
    sidechainPump(p, beat)
  }
  mix(out, pad, 0)
  return out
}

let cachedParts: { loop: Stereo; hits: Stereo[] } | undefined

function sceneIndependentParts() {
  if (!cachedParts) {
    const impact = thumpAndCrash()
    cachedParts = {
      loop: groove(),
      hits: progression.map(({ chord }) => cardChangeHit(chord, impact)),
    }
  }
  return cachedParts
}

export function composeSoundtrack(scenes: Scenes): Stereo {
  const length = Math.ceil(totalDuration(scenes) * sampleRate)
  const parts = sceneIndependentParts()
  const out: Stereo = [new Float32Array(length), new Float32Array(length)]
  for (let atSample = 0; atSample < length; atSample += loopLength * sampleRate)
    mix(out, parts.loop, atSample)
  for (const { start } of scenes) {
    dipBeforeCardChange(out, start)
    const hit = parts.hits[Math.floor(start / bar) % progression.length]
    if (hit) mix(out, hit, Math.round(start * sampleRate))
  }

  let peak = 0
  for (const c of out) for (const s of c) peak = Math.max(peak, Math.abs(s))
  const gain = peakLevel / peak
  for (const c of out) for (let i = 0; i < length; i++) c[i] = (c[i] ?? 0) * gain
  return out
}
