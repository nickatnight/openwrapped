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
import { SampleLabels } from './SteadyWidthLabels'
import { exportNames, handleNames } from './sources'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

export default function App({ holds, stage }: { holds: Hold[]; stage: StageProps }) {
  const {
    wraps,
    fileError,
    lookupError,
    sampleError,
    sampleLoading,
    busy,
    lookingUp,
    addFiles,
    addHandle,
    addSample,
  } = useWraps(vendors, year)
  const [sampleFrom, setSampleFrom] = useState<'hero' | 'showcase' | 'leaves'>()
  const sample = (from: typeof sampleFrom, name: string) => {
    setSampleFrom(from)
    void addSample(name)
  }
  const sampleErrorAt = (from: typeof sampleFrom) => (sampleFrom === from ? sampleError : '')
  // Shown as aria-busy, not disabled, so the tapped button keeps focus while the sample loads.
  const opening = (from: typeof sampleFrom) => sampleLoading && sampleFrom === from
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
          Turn your {exportNames} history into a short video and cards to share. A public{' '}
          {handleNames} profile works too.
        </p>
        <div className="hero-sample">
          <button
            type="button"
            className="button primary big"
            aria-busy={opening('hero') || undefined}
            onClick={() => sample('hero', 'Netflix')}
          >
            <SampleLabels busy={opening('hero')} />
          </button>
          <p>No file, no sign-up.</p>
          {sampleErrorAt('hero') && (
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
              your handle to the site you pick. <a href="#leaves">See what leaves this tab</a>.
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
        error={sampleErrorAt('showcase')}
        busy={opening('showcase')}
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
        <button
          type="button"
          className="button big"
          aria-busy={opening('leaves') || undefined}
          onClick={() => sample('leaves', 'Netflix')}
        >
          <SampleLabels busy={opening('leaves')} />
        </button>
        {sampleErrorAt('leaves') && (
          <p role="alert" className="callout callout-error">
            {sampleError}
          </p>
        )}
      </LeavesChapter>
    </main>
  )
}
