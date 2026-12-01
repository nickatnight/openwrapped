import { formatStat } from '../format'
import { theme } from './theme'
import type { Scenes } from './timeline'

// Canvas text quietly uses a fallback face until the real one has loaded, so wait for all three before drawing.
const faces = [
  `700 16px ${theme.fonts.display}`,
  `500 16px ${theme.fonts.body}`,
  theme.fonts.label(16),
]

/** Every character the video can draw, so loading for it fetches each subset (latin-ext and so on) it needs. */
export function sceneText(scenes: Scenes) {
  // The outro's stat is always one of the stat scenes, so the stats cover its value too.
  const values = scenes.map((s) => (s.kind === 'stat' ? formatStat(s) : ''))
  const text = `${JSON.stringify(scenes)}${values.join('')}Fun fact openwrapped.com \u2026`
  return [...new Set(text + text.toUpperCase())].join('')
}

// A face that fails to load, or a browser without document.fonts, leaves the fallback stack rather than block export.
export async function loadFonts(text = ' ') {
  await Promise.allSettled(faces.map((f) => document.fonts?.load(f, text)))
}
