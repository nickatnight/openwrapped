import { useEffect, useId, useMemo, useRef, useState } from 'react'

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
  shareUrl,
}: {
  vendor: string
  year: number
  slides: Slide[]
  /** The element that holds the video's stats as text, since the canvas has none. */
  textAlternativeId: string
  shareUrl?: string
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
  const [copy, setCopy] = useState<'copied' | 'failed'>()
  // The label goes back to Copy link, so the next click is announced again.
  useEffect(() => {
    if (copy !== 'copied') return
    const id = setTimeout(() => setCopy(undefined), 2000)
    return () => clearTimeout(id)
  }, [copy])

  async function onCopyLink(url: string) {
    setCopy(undefined)
    try {
      await navigator.clipboard.writeText(url)
      setCopy('copied')
    } catch {
      setCopy('failed')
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
          {shareUrl && (
            <button
              type="button"
              className="button secondary"
              onClick={() => void onCopyLink(shareUrl)}
            >
              <span className="steady">
                <span aria-hidden={copy === 'copied' || undefined}>Copy link</span>
                <span aria-hidden={copy !== 'copied' || undefined}>Link copied</span>
              </span>
            </button>
          )}
        </div>
        {shareUrl && (
          <p role="status" className="visually-hidden">
            {copy === 'copied' ? 'Link copied' : ''}
          </p>
        )}
        {/* The wrap's own link, since the address bar may hold a later lookup's. */}
        {copy === 'failed' && (
          <p role="alert" className="callout callout-error">
            Couldn't copy the link. Copy it from here:
            {/* A field, since a long-press on a phone selects one word of running text, not the whole link. */}
            <input
              readOnly
              className="share-link"
              value={shareUrl}
              aria-label="Link to this wrap"
              onFocus={(e) => e.currentTarget.select()}
            />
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
