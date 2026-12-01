export const theme = {
  colors: {
    pink: '#F0658A',
    lavender: '#7C5CFA',
    butter: '#FFD84D',
    mint: '#6FF2B0',
    cream: '#FFF4F6',
    ink: '#1B1030',
    white: '#FFFFFF',
  },
  fonts: {
    display: "'Fredoka Variable', ui-rounded, sans-serif",
    body: "'DM Sans Variable', system-ui, sans-serif",
    // Only weight 500 is bundled (src/ui/mount.tsx), so the token carries it rather than leave it to callers.
    label: (px: number) => `500 ${px}px 'DM Mono', ui-monospace, monospace`,
  },
  radius: { card: 48, pill: 999 },
  motion: {
    staggerMs: 80,
    leadMs: 1500,
    introMs: 3500,
    statMs: 3500,
    listMs: 2000,
    listPillMs: 300,
    outroMs: 5000,
  },
} as const

const { pink, lavender, butter, mint, ink, white } = theme.colors

export type Pair = { bg: string; text: string; accent: string; onAccent: string }

const pairs: [Pair, ...Pair[]] = [
  { bg: pink, text: ink, accent: butter, onAccent: ink },
  { bg: lavender, text: white, accent: mint, onAccent: ink },
  { bg: butter, text: ink, accent: pink, onAccent: ink },
  { bg: mint, text: ink, accent: lavender, onAccent: white },
]

export const pairFor = (sceneIndex: number) => pairs[sceneIndex % pairs.length] ?? pairs[0]

/** The pair of the scene before; its background is never this scene's background or accent. */
export const pairBefore = (sceneIndex: number) => pairFor(sceneIndex + pairs.length - 1)
