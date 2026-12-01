import { lazy, Suspense } from 'react'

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

export function WrapSection({ wrap, year }: { wrap: Wrap; year: number }) {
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
        <p className="callout">
          No activity found for {year}. Check that the export covers this year.
        </p>
      )}
      <div className="slides">
        {wrap.slides.map((s) => (
          <SlideView key={slideKey(s)} slide={s} />
        ))}
      </div>
      {wrap.slides.length > 0 && (
        <details>
          <summary>Make a video</summary>
          <Suspense fallback={<p className="callout">Loading the video studio…</p>}>
            <VideoStudio vendor={wrap.name} year={year} slides={wrap.slides} />
          </Suspense>
        </details>
      )}
    </section>
  )
}
