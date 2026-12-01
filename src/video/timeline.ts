import type { Slide, StatSlide } from '../domain'
import { theme } from './theme'

export type Intro = { kind: 'intro'; title: string; value: string }
/** The share card: the headline stat and the first ranking's top 3, if the wrap has them. */
export type Outro = { kind: 'outro'; title: string; stat?: StatSlide; tops: string[] }
/** leadIn is the lead-in beat's length in seconds (0 without one); the reveal fills the rest of `duration`. */
export type Scene = (Slide | Intro | Outro) & { start: number; duration: number; leadIn: number }
export type Scenes = [Scene, ...Scene[]]

// The one place scene lengths are set; the renderer times everything from a scene's start, leadIn and duration.
const { motion } = theme
const revealMs = (s: Slide | Intro | Outro) =>
  s.kind === 'intro'
    ? motion.introMs
    : s.kind === 'outro'
      ? motion.outroMs
      : s.kind === 'ranking'
        ? motion.listMs + motion.listPillMs * s.items.length
        : motion.statMs

export function buildScenes(vendor: string, year: number, slides: Slide[]): Scenes {
  // Summed in whole milliseconds so starts don't pick up float error.
  let startMs = 0
  const place = (s: Slide | Intro | Outro): Scene => {
    const leadMs = 'lead' in s && s.lead ? motion.leadMs : 0
    const ms = leadMs + revealMs(s)
    startMs += ms
    return { ...s, start: (startMs - ms) / 1000, duration: ms / 1000, leadIn: leadMs / 1000 }
  }
  const stats = slides.filter((s) => s.kind === 'stat')
  const ranking = slides.find((s) => s.kind === 'ranking')
  return [
    place({ kind: 'intro', title: `Your ${year}`, value: vendor }),
    ...slides.map(place),
    place({
      kind: 'outro',
      title: `${vendor} ${year}`,
      stat: stats.find((s) => typeof s.value === 'number') ?? stats[0],
      tops: ranking?.items.slice(0, 3).map((i) => i.label) ?? [],
    }),
  ]
}

export const totalDuration = (scenes: Scenes) => scenes.reduce((sum, s) => sum + s.duration, 0)

export const sceneAt = (scenes: Scenes, t: number) =>
  scenes.filter((s) => s.start <= t).at(-1) ?? scenes[0]
