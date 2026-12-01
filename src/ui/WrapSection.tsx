import { lazy, Suspense } from 'react'

import type { VideoStudio as Studio } from '../video/VideoStudio'
import { SlideView } from './SlideView'
import type { Wrap } from './useWraps'

const StudioUnavailable: typeof Studio = () => (
  <p role="alert" className="callout callout-error">
    The video tools couldn't load. Reload the page to try again.
  </p>
)

// The renderer and encoder load only once a wrap exists, keeping them out of the page's first download. A deploy
// replaces the hashed chunk, so a tab opened before it can fail to load it; the wrap then stays on screen.
const VideoStudio = lazy(() => {
  // Fetch the canvas fonts alongside the studio's code, not after it mounts. A failure here needs no message:
  // the studio's own import reports it.
  void import('../video/fonts').then(
    (f) => f.loadFonts(),
    () => undefined,
  )
  return import('../video/VideoStudio').then(
    (m) => ({ default: m.VideoStudio }),
    () => ({ default: StudioUnavailable }),
  )
})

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
          // Uber's rides and Eats each add a "Busiest day", so the title alone can repeat.
          <SlideView key={`${s.title} ${s.kind === 'stat' ? s.detail : s.unit}`} slide={s} />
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
