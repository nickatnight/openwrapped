import { VideoStudio } from '../video/VideoStudio'
import { SlideView } from './SlideView'
import type { Wrap } from './useWraps'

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
        {wrap.slides.map((s, i) => (
          <SlideView key={`${i}-${s.title}`} slide={s} />
        ))}
      </div>
      {wrap.slides.length > 0 && (
        <details>
          <summary>Make a video</summary>
          <VideoStudio vendor={wrap.name} year={year} slides={wrap.slides} />
        </details>
      )}
    </section>
  )
}
