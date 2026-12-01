import { theme } from './theme'

// Canvas text quietly uses a fallback face until the real one has loaded, so wait for all three before drawing.
const faces = [
  `700 16px ${theme.fonts.display}`,
  `500 16px ${theme.fonts.body}`,
  theme.fonts.label(16),
]

// A face that fails to load, or a browser without document.fonts, leaves the fallback stack rather than block export.
export async function loadFonts() {
  await Promise.allSettled(faces.map((f) => document.fonts?.load(f)))
}
