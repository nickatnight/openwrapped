import { lazy, Suspense, useId, useState } from 'react'

import type { Slide } from '../domain'
import type { VideoStudio as Studio } from '../video/VideoStudio'
import { SlideView } from './SlideView'
import type { Wrap } from './useWraps'

const StudioUnavailable: typeof Studio = () => (
  <p role="alert" className="callout callout-error">
    The video tools couldn't load. Reload the page to try again.
  </p>
)

// A failed prefetch shows nothing: the studio's own import reports the failure.
const prefetchFonts = () =>
  import('../video/fonts').then(
    (f) => f.warmFonts(),
    () => undefined,
  )

const VideoStudio = lazy(() => {
  void prefetchFonts()
  return import('../video/VideoStudio').then(
    (m) => ({ default: m.VideoStudio }),
    () => ({ default: StudioUnavailable }),
  )
})

const slideKey = (s: Slide) => `${s.title} ${s.kind === 'stat' ? s.detail : s.unit}`

function CanvasTextAlternative({ id, slides }: { id: string; slides: Slide[] }) {
  return (
    <div id={id} className="visually-hidden">
      {slides.map((s) => (
        <SlideView key={slideKey(s)} slide={s} />
      ))}
    </div>
  )
}

export function WrapSection({ wrap, year }: { wrap: Wrap; year: number }) {
  const statsId = useId()
  const [picked, setPicked] = useState<Wrap>()
  // A new drop brings new profile objects, so an older pick falls back to Everyone.
  const shown = picked && wrap.profiles?.includes(picked) ? picked : wrap
  return (
    <section className="wrap">
      <h2>
        {wrap.name} {year}
      </h2>
      {wrap.profiles && (
        <fieldset className="profiles">
          <legend>Profile</legend>
          {[undefined, ...wrap.profiles].map((p) => (
            <label key={p?.name ?? ''}>
              <input
                type="radio"
                name={statsId}
                className="visually-hidden"
                checked={(p ?? wrap) === shown}
                onChange={() => setPicked(p)}
              />
              {p?.name ?? 'Everyone'}
            </label>
          ))}
        </fieldset>
      )}
      {wrap.error && (
        <p role="alert" className="callout callout-error">
          Couldn't parse this export: {wrap.error}
        </p>
      )}
      {!wrap.error && !wrap.slides.length && (
        <p className="callout">No activity found for {year}.</p>
      )}
      <CanvasTextAlternative id={statsId} slides={shown.slides} />
      {wrap.slides.length > 0 && (
        <Suspense fallback={<p className="callout">Loading the video studio…</p>}>
          <VideoStudio
            // A no-break space keeps the dot beside the vendor when the video wraps the name.
            vendor={shown === wrap ? wrap.name : `${wrap.name}\u00a0· ${shown.name}`}
            year={year}
            slides={shown.slides}
            textAlternativeId={statsId}
          />
        </Suspense>
      )}
    </section>
  )
}
