import { theme } from './theme'

// Canvas text quietly uses a fallback face until the real one has loaded, so wait for all three before drawing.
const faces = [
  `700 16px ${theme.fonts.display}`,
  `500 16px ${theme.fonts.body}`,
  `500 16px ${theme.fonts.label}`,
]

export async function loadFonts() {
  try {
    await Promise.all(faces.map((f) => document.fonts.load(f)))
  } catch {
    // A face that can't load leaves the fallback stack: a video in it beats no video at all.
  }
}
