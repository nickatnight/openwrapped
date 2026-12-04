import { useEffect, useRef, useState } from 'react'

import { DocTitle } from '@/components/ui/DocTitle'
import { vendors } from '@/lib/vendors'
import { year } from '@/lib/year'

import { DropZone } from './DropZone'
import { ExportChapter } from './ExportChapter'
import { HandleForm } from './HandleForm'
import { HowItWorks } from './HowItWorks'
import type { Hold, StageProps } from './holds'
import { LeavesChapter } from './LeavesChapter'
import { Showcase } from './Showcase'
import { Stage } from './Stage'
import { exportNames, handleNames } from './sources'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

export default function App({ holds, stage }: { holds: Hold[]; stage: StageProps }) {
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
  // Which See a sample wrap was pressed, so a failure shows beside that button.
  const [sampleFrom, setSampleFrom] = useState<'hero' | 'showcase' | 'leaves'>()
  const sample = (from: typeof sampleFrom, name: string) => {
    setSampleFrom(from)
    void addSample(name)
  }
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
    <main className="home">
      <section className="hero">
        <DocTitle lines={[`Your ${year},`, 'wrapped.']} />
        <p className="lede">
          Turn your {exportNames} history, or a public {handleNames} profile, into a short video and
          cards to share.
        </p>
        <div className="hero-sample">
          <button
            type="button"
            className="button primary big"
            onClick={() => sample('hero', 'Netflix')}
          >
            See a sample wrap
          </button>
          <p>No file, no sign-up.</p>
          {sampleFrom === 'hero' && sampleError && (
            <p role="alert" className="callout callout-error">
              {sampleError}
            </p>
          )}
        </div>
        <Stage {...stage} />
        <div className="hero-actions">
          <HandleForm busy={lookingUp} lookupError={lookupError} onLookup={addHandle} />
          <p className="privacy">
            <span>
              <b>It all runs in this tab.</b> Your files never leave your browser. A lookup sends
              only your handle and the year (for GitLab, also the account number GitLab gives it),
              and only to the site you pick. For Hacker News, that's HN Search, run by Algolia.{' '}
              <a href="#leaves">See what leaves this tab</a>.
            </span>
          </p>
          <p className="file-hint">
            Have a {exportNames} export? <a href="#export">Drop it in below</a>.
          </p>
        </div>
      </section>
      <div ref={results} className="results">
        {wraps.map((w) => (
          <WrapSection key={`${w.sample ? 'sample ' : ''}${w.name}`} wrap={w} year={year} />
        ))}
      </div>
      <Showcase
        holds={holds}
        onSample={(name) => sample('showcase', name)}
        error={sampleFrom === 'showcase' ? sampleError : ''}
      />
      <HowItWorks holds={holds} />
      <ExportChapter>
        <DropZone busy={busy} onFiles={addFiles} />
        {fileError && (
          <p role="alert" className="callout callout-error">
            {fileError}
          </p>
        )}
      </ExportChapter>
      <LeavesChapter>
        <button type="button" className="button big" onClick={() => sample('leaves', 'Netflix')}>
          See a sample wrap
        </button>
        {sampleFrom === 'leaves' && sampleError && (
          <p role="alert" className="callout callout-error">
            {sampleError}
          </p>
        )}
      </LeavesChapter>
    </main>
  )
}
