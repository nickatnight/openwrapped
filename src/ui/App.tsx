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

// Sources with a guide first, so the linked names sit together.
const worksWith = [
  ...vendors,
  ...handleSources.filter((s) => s.guide),
  ...handleSources.filter((s) => !s.guide),
]

export default function App() {
  const { wraps, fileError, lookupError, busy, lookingUp, addFiles, addHandle } = useWraps(
    vendors,
    year,
  )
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
        <div className="hero-actions">
          <DropZone busy={busy} onFiles={addFiles} />
          {fileError && (
            <p role="alert" className="callout callout-error">
              {fileError}
            </p>
          )}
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
        </div>
      </section>
      <div ref={results} className="results">
        {wraps.map((w) => (
          <WrapSection key={w.name} wrap={w} year={year} />
        ))}
      </div>
      <ExportGuide vendors={vendors} />
    </main>
  )
}
