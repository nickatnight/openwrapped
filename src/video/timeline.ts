import type { Slide, StatSlide } from '../domain'
import { theme } from './theme'

export type Intro = { kind: 'intro'; title: string; value: string }
/** The share card: the headline stat and the first ranking's top 3, if the wrap has them. */
export type Outro = { kind: 'outro'; title: string; stat?: StatSlide; tops: string[] }
export type Scene = (Slide | Intro | Outro) & { start: number; duration: number }
export type Scenes = [Scene, ...Scene[]]

// The one place scene length is set; the renderer times everything from a scene's start and duration.
const duration = theme.motion.sceneMs / 1000

export function buildScenes(vendor: string, year: number, slides: Slide[]): Scenes {
  let start = 0
  const place = (s: Slide | Intro | Outro): Scene => {
    start += duration
    return { ...s, start: start - duration, duration }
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
