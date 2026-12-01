import type { Slide } from '../domain'

export type Scene = Slide & { start: number; duration: number }
export type Scenes = [Scene, ...Scene[]]

export function buildScenes(vendor: string, year: number, slides: Slide[]): Scenes {
  let start = 0
  const place = (s: Slide, duration: number): Scene => {
    start += duration
    return { ...s, start: start - duration, duration }
  }
  return [
    place({ kind: 'stat', title: `Your ${year} on`, value: vendor, detail: 'Wrapped' }, 2.5),
    ...slides.map((s) => place(s, 3.5)),
    place(
      {
        kind: 'stat',
        title: 'Get yours at',
        value: 'OpenWrapped',
        detail: 'Made in your browser, from your own data',
      },
      2.5,
    ),
  ]
}

export const totalDuration = (scenes: Scenes) => scenes.reduce((sum, s) => sum + s.duration, 0)

export const sceneAt = (scenes: Scenes, t: number) =>
  scenes.filter((s) => s.start <= t).at(-1) ?? scenes[0]
