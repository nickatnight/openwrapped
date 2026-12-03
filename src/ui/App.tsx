import { useEffect, useRef } from 'react'

import { year } from '../domain'
import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'
import { DropZone } from './DropZone'
import { ExportGuide } from './ExportGuide'
import { HandleForm } from './HandleForm'
import { SampleStack } from './SampleStack'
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
        <div className="hero-head">
          <h1>Your {year}, wrapped.</h1>
          <p className="lede">
            Turn your data exports into a video and image cards you can share. Files are read in
            your browser and never uploaded.
          </p>
        </div>
        <SampleStack />
        <div className="hero-drop">
          <DropZone busy={busy} onFiles={addFiles} />
          {fileError && (
            <p role="alert" className="callout callout-error">
              {fileError}
            </p>
          )}
        </div>
        <div className="hero-actions">
          <HandleForm busy={lookingUp} lookupError={lookupError} onLookup={addHandle} />
          <p className="privacy">
            A lookup sends only your handle, to the one site you pick. For Hacker News that's HN
            Search, run by Algolia.
          </p>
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
