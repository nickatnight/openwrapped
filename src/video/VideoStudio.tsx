import { useMemo, useState } from 'react'

import type { Slide } from '../domain'
import { formats } from './formats'
import { createRenderer } from './render'
import { templates } from './templates'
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
  const [template, setTemplate] = useState(templates[0])
  const [format, setFormat] = useState(formats[0])
  const [error, setError] = useState('')
  const render = useMemo(
    () => createRenderer(scenes, template, format, { vendor, year }),
    [scenes, template, format, vendor, year],
  )
  const soundtrack = useSoundtrack(setError)
  const { canvas, playing, toggle, pause } = usePlayback(render, duration, soundtrack.play)
  const { progress, start } = useExport(setError)

  function onExport() {
    pause()
    void start(
      { render, duration, format, audio: soundtrack.audio?.buffer ?? null },
      `${vendor}-${year}-wrapped.mp4`.toLowerCase(),
    )
  }

  const busy = progress !== null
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
          <span>Template</span>
          <select
            value={template.name}
            onChange={(e) =>
              setTemplate(templates.find((t) => t.name === e.target.value) ?? template)
            }
            disabled={busy}
          >
            {templates.map((t) => (
              <option key={t.name}>{t.name}</option>
            ))}
          </select>
        </label>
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
          <button className="button secondary" onClick={soundtrack.remove} disabled={busy}>
            Remove {soundtrack.audio.name}
          </button>
        )}
        <div className="actions">
          <button className="button secondary" onClick={toggle} disabled={busy}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <button className="button primary" onClick={onExport} disabled={busy}>
            {busy ? 'Exporting…' : 'Export MP4'}
          </button>
        </div>
        {busy && <progress value={progress} aria-label="Export progress" />}
        {error && (
          <p role="alert" className="callout callout-error">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
