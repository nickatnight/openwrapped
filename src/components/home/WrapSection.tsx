import { lazy, Suspense, useId, useState } from 'react'

import type { VideoStudio as Studio } from '@/components/studio/VideoStudio'
import type { ProfileWrap, Slide } from '@/types/domain'

import { SlideView } from './SlideView'
import type { Wrap } from './useWraps'

const StudioUnavailable: typeof Studio = () => (
  <p role="alert" className="callout callout-error">
    The video tools couldn't load. Reload the page to try again.
  </p>
)

// A failed prefetch shows nothing: the studio's own import reports the failure.
const prefetchFonts = () =>
  import('@/lib/video/fonts').then(
    (f) => f.warmFonts(),
    () => undefined,
  )

const VideoStudio = lazy(() => {
  void prefetchFonts()
  return import('@/components/studio/VideoStudio').then(
    (m) => ({ default: m.VideoStudio }),
    () => ({ default: StudioUnavailable }),
  )
})

const nbsp = '\u00a0'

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
  const [picked, setPicked] = useState<ProfileWrap>()
  const profile = wrap.profiles?.find((p) => p === picked)
  const slides = (profile ?? wrap).slides
  return (
    <section className="wrap">
      <h2>
        {wrap.sample && 'Sample '}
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
                checked={p === profile}
                onChange={() => setPicked(p)}
              />
              {p?.name ?? 'Everyone'}
            </label>
          ))}
        </fieldset>
      )}
      {wrap.error && (
        <p role="alert" className="callout callout-error">
          Couldn't read this export: {wrap.error}
        </p>
      )}
      {!wrap.error && !wrap.slides.length && (
        <p className="callout">No activity found for {year}.</p>
      )}
      <CanvasTextAlternative id={statsId} slides={slides} />
      {wrap.slides.length > 0 && (
        <Suspense fallback={<p className="callout studio-loading">Loading the video studio…</p>}>
          <VideoStudio
            vendor={profile ? `${wrap.name}${nbsp}· ${profile.name}` : wrap.name}
            year={year}
            slides={slides}
            textAlternativeId={statsId}
            shareUrl={wrap.shareUrl}
          />
        </Suspense>
      )}
    </section>
  )
}
