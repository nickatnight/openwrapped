import { useEffect, useRef } from 'react'

import { year } from '../domain'
import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'
import { DocTitle } from './DocTitle'
import { DropZone } from './DropZone'
import { ExportGuide } from './ExportGuide'
import { HandleForm } from './HandleForm'
import { Loop, PauseLoops } from './Loop'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

const worksWith = [
  ...vendors,
  ...handleSources.filter((s) => s.guide),
  ...handleSources.filter((s) => !s.guide),
]

export default function App() {
  const {
    wraps,
    fileError,
    lookupError,
    sampleError,
    busy,
    lookingUp,
    addFiles,
    addHandle,
    addSample,
  } = useWraps(vendors, year)
  const results = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!wraps.length) return
    // Two frames later, so the inserted results are painted before the jump; in one frame Chrome scores both as a layout shift.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }))
    })
    return () => cancelAnimationFrame(id)
  }, [wraps])
  return (
    <main>
      <section className="hero">
        <DocTitle
          lines={[`Your ${year},`, 'wrapped.']}
          slot={
            <Loop src="/samples/hero.mp4" poster="/samples/hero.webp" width={432} height={768} />
          }
        />
        <p className="lede">
          Drop an export or type a handle, and this tab makes your video and cards. Files are never
          uploaded.
        </p>
        <PauseLoops />
        <div className="hero-drop">
          <DropZone busy={busy} onFiles={addFiles} />
          {fileError && (
            <p role="alert" className="callout callout-error">
              {fileError}
            </p>
          )}
          <div className="chips">
            <span>Works with</span>{' '}
            <ul>
              {worksWith.map((s) => (
                <li key={s.name}>
                  {s.guide ? (
                    <a
                      href={`${import.meta.env.BASE_URL}${s.guide}`}
                      aria-label={`${s.name} guide`}
                    >
                      {s.name}
                    </a>
                  ) : (
                    s.name
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="hero-actions">
          <HandleForm busy={lookingUp} lookupError={lookupError} onLookup={addHandle} />
          <p className="privacy">
            A lookup sends only your handle, to the one site you pick. For Hacker News that's HN
            Search, run by Algolia.
          </p>
          <form
            className="try-sample"
            onSubmit={(e) => {
              e.preventDefault()
              void addSample(String(new FormData(e.currentTarget).get('service')))
            }}
          >
            <label>
              No export yet? Try
              <select name="service">
                {worksWith.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="button secondary">
              See a sample wrap
            </button>
          </form>
          {sampleError && (
            <p role="alert" className="callout callout-error">
              {sampleError}
            </p>
          )}
        </div>
      </section>
      <div ref={results} className="results">
        {wraps.map((w) => (
          <WrapSection key={`${w.sample ? 'sample ' : ''}${w.name}`} wrap={w} year={year} />
        ))}
      </div>
      <ExportGuide vendors={vendors} />
    </main>
  )
}
