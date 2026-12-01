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
    /** Scene labels: uppercase, widely tracked, weight 500 only. */
    label: "'DM Mono', ui-monospace, monospace",
  },
  radius: { card: 48, pill: 999 },
  motion: {
    staggerMs: 80,
    /** The optional lead-in beat before a stat or list is revealed. */
    leadMs: 1500,
    introMs: 3500,
    statMs: 3500,
    /** A top list's reveal: a base plus a beat per pill. */
    listMs: 2000,
    listPillMs: 300,
    outroMs: 5000,
  },
} as const

const { pink, lavender, butter, mint, ink, white } = theme.colors

export type Pair = { bg: string; text: string; accent: string; onAccent: string }

// Scene backgrounds in rotation order. Text sits on bg; the key card or pill is the accent fill with onAccent text.
const pairs: [Pair, ...Pair[]] = [
  { bg: pink, text: ink, accent: butter, onAccent: ink },
  { bg: lavender, text: white, accent: mint, onAccent: ink },
  { bg: butter, text: ink, accent: pink, onAccent: ink },
  { bg: mint, text: ink, accent: lavender, onAccent: white },
]

export const pairFor = (sceneIndex: number) => pairs[sceneIndex % pairs.length] ?? pairs[0]
