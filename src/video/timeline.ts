import type { Slide, StatSlide } from '../domain'
import { theme } from './theme'

export type Intro = { kind: 'intro'; title: string; value: string }
export type Outro = { kind: 'outro'; title: string; stat?: StatSlide; tops: string[] }
export type Scene = (Slide | Intro | Outro) & { start: number; duration: number; leadIn: number }
export type Scenes = [Scene, ...Scene[]]

const { motion } = theme
function revealMs(s: Slide | Intro | Outro) {
  switch (s.kind) {
    case 'intro':
      return motion.introMs
    case 'stat':
      return motion.statMs
    case 'ranking':
      return motion.listMs + motion.listPillMs * s.items.length
    case 'outro':
      return motion.outroMs
  }
}

export function buildScenes(vendor: string, year: number, slides: Slide[]): Scenes {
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

/** How long a scene takes to fade out and wipe into the next one, in seconds. */
export const outTime = 0.3

/**
 * One settled frame per scene, for stills: 0.1 s before its fade-out starts (on the edge itself,
 * float error starts the wipe), and the held share card at the end.
 */
export const cardTimes = (scenes: Scenes) =>
  scenes.map((scene, i) => ({
    scene,
    t:
      i === scenes.length - 1
        ? totalDuration(scenes)
        : scene.start + scene.duration - outTime - 0.1,
  }))
