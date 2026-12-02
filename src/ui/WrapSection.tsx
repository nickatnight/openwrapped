import { lazy, Suspense, useId } from 'react'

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
  return (
    <section className="wrap">
      <h2>
        {wrap.name} {year}
      </h2>
      {wrap.error && (
        <p role="alert" className="callout callout-error">
          Couldn't parse this export: {wrap.error}
        </p>
      )}
      {!wrap.error && !wrap.slides.length && (
        <p className="callout">No activity found for {year}.</p>
      )}
      <CanvasTextAlternative id={statsId} slides={wrap.slides} />
      {wrap.slides.length > 0 && (
        <Suspense fallback={<p className="callout">Loading the video studio…</p>}>
          <VideoStudio
            vendor={wrap.name}
            year={year}
            slides={wrap.slides}
            textAlternativeId={statsId}
          />
        </Suspense>
      )}
    </section>
  )
}
