import { formatStat } from '@/lib/format'

import { theme } from './theme'
import type { Scenes } from './timeline'

// Canvas text quietly uses a fallback face until the real one has loaded, so wait for all three before drawing.
const faces = [
  `700 16px ${theme.fonts.display}`,
  `500 16px ${theme.fonts.body}`,
  theme.fonts.label(16),
]

export function glyphsDrawn(scenes: Scenes) {
  const values = scenes.map((s) => {
    if (s.kind === 'stat') return formatStat(s)
    if (s.kind === 'outro' && s.stat) return formatStat(s.stat)
    return ''
  })
  const text = `${JSON.stringify(scenes)}${values.join('')}Fun fact openwrapped.com \u2026`
  return [...new Set(text + text.toUpperCase())].join('')
}

export async function loadFonts(text: string) {
  await Promise.allSettled(faces.map((f) => document.fonts?.load(f, text)))
}

/** Starts each face's base download before the studio knows what it will draw. */
export const warmFonts = () => loadFonts(' ')
