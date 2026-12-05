import { useId, useMemo, useRef, useState } from 'react'

import { inAppBrowser } from '@/lib/inAppBrowser'
import { glyphsDrawn } from '@/lib/video/fonts'
import { formats } from '@/lib/video/formats'
import { createRenderer } from '@/lib/video/render'
import { buildScenes, cardTimes, type Scene, totalDuration } from '@/lib/video/timeline'
import type { Slide } from '@/types/domain'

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
  link,
}: {
  vendor: string
  year: number
  slides: Slide[]
  /** The element that holds the video's stats as text, since the canvas has none. */
  textAlternativeId: string
  /** The address that runs this wrap's lookup again. Wraps from files and samples have none. */
  link?: string
}) {
  const scenes = useMemo(() => buildScenes(vendor, year, slides), [vendor, year, slides])
  const duration = totalDuration(scenes)
  const [format, setFormat] = useState(formats[0])
  const [error, setError] = useState('')
  const render = useMemo(() => createRenderer(scenes, format), [scenes, format])
  const soundtrack = useSoundtrack(setError, duration)
  const removeOrUseDefaultButton = useRef<HTMLButtonElement>(null)
  const soundtrackNow = useId()
  const fontText = useMemo(() => glyphsDrawn(scenes), [scenes])
  const { canvas, playing, toggle, pause } = usePlayback(render, duration, soundtrack.play, {
    posterTime: scenes[0].duration / 2,
    fontText,
  })
  const { progress, saving, start, saveCards } = useExport(setError, fontText)
  const name = downloadName(vendor, year)
  // Kept per link, so a new lookup's wrap offers its own link afresh.
  const [copiedLink, setCopiedLink] = useState<string>()

  async function onCopyLink(link: string) {
    setError('')
    try {
      await navigator.clipboard.writeText(link)
      setCopiedLink(link)
    } catch {
      // Also catches a missing navigator.clipboard, which pages without https have.
      setError("Couldn't copy the link. Copy it from the address bar instead.")
    }
  }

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
        {inAppBrowser(navigator.userAgent) && (
          <p className="callout in-app">
            Saving may not work inside this app. Open {location.host} in Safari or Chrome to save
            your video.
          </p>
        )}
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
          {link && (
            <button
              type="button"
              className="button secondary"
              onClick={() => void onCopyLink(link)}
            >
              {/* Both labels share one cell, so the button keeps its width when it says it copied. */}
              <span className="steady">
                <span aria-hidden={copiedLink === link || undefined}>Copy link</span>
                <span aria-hidden={copiedLink !== link || undefined}>Link copied</span>
              </span>
            </button>
          )}
        </div>
        {link && (
          <p role="status" className="visually-hidden">
            {copiedLink === link ? 'Link copied' : ''}
          </p>
        )}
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
        <fieldset className="field soundtrack" aria-describedby={soundtrackNow}>
          <legend>Soundtrack</legend>
          <p id={soundtrackNow} className="soundtrack-now" role="status">
            {soundtrack.name ?? 'None. The video is silent.'}
          </p>
          <div className="actions">
            <label className="file">
              <input
                className="visually-hidden"
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  void soundtrack.load(e.target.files?.[0])
                  e.target.value = ''
                }}
                disabled={busy}
              />
              <span className="button secondary">Choose audio</span>
            </label>
            {(soundtrack.name || soundtrack.canPickDefault) && (
              <button
                ref={removeOrUseDefaultButton}
                type="button"
                className="button secondary"
                onClick={soundtrack.name ? soundtrack.remove : soundtrack.pickDefault}
                aria-label={soundtrack.name ? `Remove ${soundtrack.name}` : undefined}
                disabled={busy}
              >
                {soundtrack.name ? 'Remove' : 'Use default beat'}
              </button>
            )}
            {soundtrack.name && soundtrack.canPickDefault && (
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  soundtrack.pickDefault()
                  removeOrUseDefaultButton.current?.focus()
                }}
                disabled={busy}
              >
                Use default beat
              </button>
            )}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
