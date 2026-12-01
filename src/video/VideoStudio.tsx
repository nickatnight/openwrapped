import { useMemo, useState } from 'react'

import type { Slide } from '../domain'
import { glyphsDrawn } from './fonts'
import { formats } from './formats'
import { createRenderer } from './render'
import { buildScenes, totalDuration } from './timeline'
import { useExport } from './useExport'
import { usePlayback } from './usePlayback'
import { useSoundtrack } from './useSoundtrack'

export function VideoStudio({
  vendor,
  year,
  slides,
}: {
  vendor: string
  year: number
  slides: Slide[]
}) {
  const scenes = useMemo(() => buildScenes(vendor, year, slides), [vendor, year, slides])
  const duration = totalDuration(scenes)
  const [format, setFormat] = useState(formats[0])
  const [error, setError] = useState('')
  const render = useMemo(() => createRenderer(scenes, format), [scenes, format])
  const soundtrack = useSoundtrack(setError)
  const fontText = useMemo(() => glyphsDrawn(scenes), [scenes])
  const { canvas, playing, toggle, pause } = usePlayback(render, duration, soundtrack.play, {
    posterTime: scenes[0].duration / 2,
    fontText,
  })
  const { progress, saving, start, saveImage } = useExport(setError, fontText)
  const name = `${vendor}-${year}-wrapped`.toLowerCase()

  function onExport() {
    pause()
    void start({ render, duration, format, audio: soundtrack.audio?.buffer ?? null }, `${name}.mp4`)
  }

  const exporting = progress !== null
  const busy = exporting || saving
  return (
    <div className="video">
      <canvas
        ref={canvas}
        width={format.w}
        height={format.h}
        aria-label={`${vendor} ${year} video preview`}
      />
      <div className="controls">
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
        {soundtrack.audio && (
          <button
            type="button"
            className="button secondary"
            onClick={soundtrack.remove}
            disabled={busy}
          >
            Remove {soundtrack.audio.name}
          </button>
        )}
        <div className="actions">
          <button type="button" className="button secondary" onClick={toggle} disabled={busy}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="button secondary"
            onClick={() => void saveImage(render, format, duration, `${name}.png`)}
            disabled={busy}
          >
            Save image
          </button>
          <button type="button" className="button primary" onClick={onExport} disabled={busy}>
            {exporting ? 'Exporting…' : 'Export MP4'}
          </button>
        </div>
        {exporting && <progress value={progress} aria-label="Export progress" />}
        {error && (
          <p role="alert" className="callout callout-error">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
