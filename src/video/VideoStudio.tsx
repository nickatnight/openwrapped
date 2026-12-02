import { useMemo, useState } from 'react'

import type { Slide } from '../domain'
import { glyphsDrawn } from './fonts'
import { formats } from './formats'
import { createRenderer } from './render'
import { buildScenes, cardTimes, type Scene, totalDuration } from './timeline'
import { useExport } from './useExport'
import { usePlayback } from './usePlayback'
import { useSoundtrack } from './useSoundtrack'

function cardLabel(s: Scene) {
  if (s.kind === 'intro') return 'intro'
  if (s.kind === 'outro') return 'share'
  return s.title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export const downloadName = (vendor: string, year: number) =>
  `${vendor}-${year}-wrapped`.toLowerCase().replace(/[^a-z0-9]+/g, '-')

const cardName = (s: Scene, i: number) => `${String(i + 1).padStart(2, '0')}-${cardLabel(s)}.png`

export function VideoStudio({
  vendor,
  year,
  slides,
  textAlternativeId,
}: {
  vendor: string
  year: number
  slides: Slide[]
  /** The element that holds the video's stats as text, since the canvas has none. */
  textAlternativeId: string
}) {
  const scenes = useMemo(() => buildScenes(vendor, year, slides), [vendor, year, slides])
  const duration = totalDuration(scenes)
  const [format, setFormat] = useState(formats[0])
  const [error, setError] = useState('')
  const render = useMemo(() => createRenderer(scenes, format), [scenes, format])
  const soundtrack = useSoundtrack(setError, scenes)
  const fontText = useMemo(() => glyphsDrawn(scenes), [scenes])
  const { canvas, playing, toggle, pause } = usePlayback(render, duration, soundtrack.play, {
    posterTime: scenes[0].duration / 2,
    fontText,
  })
  const { progress, saving, start, saveCards } = useExport(setError, fontText)
  const name = downloadName(vendor, year)

  function onSaveCards() {
    pause()
    const cards = cardTimes(scenes).map(({ scene, t }, i) => ({ name: cardName(scene, i), t }))
    void saveCards(render, format, cards, `${name}-cards.zip`)
  }

  function onExport() {
    pause()
    void start({ render, duration, format, audio: soundtrack.exportAudio }, `${name}.mp4`)
  }

  const exporting = progress !== null
  const busy = exporting || saving
  return (
    <div className="video">
      <canvas
        ref={canvas}
        width={format.w}
        height={format.h}
        role="img"
        aria-label={`${vendor} ${year} video preview`}
        aria-describedby={textAlternativeId}
      />
      <div className="controls">
        <div className="actions">
          <button type="button" className="button secondary" onClick={toggle} disabled={busy}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" className="button secondary" onClick={onSaveCards} disabled={busy}>
            {saving ? 'Making cards…' : 'Download cards'}
          </button>
          <button
            type="button"
            className="button primary"
            onClick={onExport}
            disabled={busy || soundtrack.loading}
          >
            {exporting ? 'Exporting…' : 'Export MP4'}
          </button>
        </div>
        {exporting && <progress value={progress} aria-label="Export progress" />}
        {error && (
          <p role="alert" className="callout callout-error">
            {error}
          </p>
        )}
        <label className="field">
          <span>Size</span>
          <select
            value={format.name}
            onChange={(e) => setFormat(formats.find((f) => f.name === e.target.value) ?? format)}
            disabled={busy}
          >
            {formats.map((f) => (
              <option key={f.name}>{f.name}</option>
            ))}
          </select>
        </label>
        <label className="field file">
          <span>Soundtrack (optional)</span>
          <input
            className="visually-hidden"
            type="file"
            accept="audio/*"
            onChange={(e) => soundtrack.load(e.target.files?.[0])}
            disabled={busy}
          />
          <span className="button secondary">Choose audio</span>
        </label>
        {soundtrack.name && (
          <button
            type="button"
            className="button secondary"
            onClick={soundtrack.remove}
            disabled={busy}
          >
            Remove {soundtrack.name}
          </button>
        )}
        {soundtrack.canPickDefault && (
          <button
            type="button"
            className="button secondary"
            onClick={soundtrack.pickDefault}
            disabled={busy}
          >
            Use default beat
          </button>
        )}
      </div>
    </div>
  )
}
