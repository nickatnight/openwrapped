import { useEffect, useRef } from 'react'

import { year } from '../domain'
import { vendors } from '../vendors'
import { DropZone } from './DropZone'
import { ExportGuide } from './ExportGuide'
import { SampleStack } from './SampleStack'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

export default function App() {
  const { wraps, error, busy, addFiles } = useWraps(vendors, year)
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
        <div className="hero-copy">
          <h1>Your {year}, wrapped.</h1>
          <p className="lede">
            Turn your data exports into story slides and a video you can share.
          </p>
          <DropZone busy={busy} onFiles={addFiles} />
          {error && (
            <p role="alert" className="callout callout-error">
              {error}
            </p>
          )}
          <p className="privacy">Read in your browser. Nothing is uploaded.</p>
          <div className="chips">
            <span>Works with</span>
            <ul>
              {vendors.map((v) => (
                <li key={v.name}>{v.name}</li>
              ))}
            </ul>
          </div>
        </div>
        <SampleStack />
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
