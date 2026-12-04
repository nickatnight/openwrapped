import { useEffect, useRef, useState } from 'react'

import { ExportGuide, worksWith } from '@/components/guides/ExportGuide'
import { DocTitle } from '@/components/ui/DocTitle'
import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'
import { year } from '@/lib/year'

import { DropZone } from './DropZone'
import { HandleForm } from './HandleForm'
import type { Hold, StageProps } from './holds'
import { Showcase } from './Showcase'
import { Stage } from './Stage'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

const base = import.meta.env.BASE_URL
const or = new Intl.ListFormat('en', { type: 'disjunction' })
const exports = or.format(vendors.map((v) => v.name))
const handles = or.format(handleSources.map((s) => s.name))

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
  const [sampleFrom, setSampleFrom] = useState<'hero' | 'showcase'>()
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
          Turn your {exports} history, or a public {handles} profile, into a short video and cards
          to share.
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
              and only to the site you pick. For Hacker News, that's HN Search, run by Algolia.
            </span>
          </p>
          <p className="file-hint">
            Have a {exports} export? <a href="#export">Drop it in below</a>.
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
      <ExportGuide vendors={vendors} />
      <section id="export" className="export">
        <h2>Have a data export?</h2>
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
                  <a href={`${base}${s.guide}`} aria-label={`${s.name} guide`}>
                    {s.name}
                  </a>
                ) : (
                  s.name
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Features />
    </main>
  )
}

function Features() {
  return (
    <section className="features">
      <h2 className="visually-hidden">What you get</h2>
      <p className="statement">
        Your files open in this tab and stay there. You get an{' '}
        <span className="nowrap">
          MP4
          <span aria-hidden="true" className="slot slot-frame">
            <img src={`${base}samples/hero.webp`} alt="" width={480} height={270} />
          </span>
        </span>{' '}
        and every card as a{' '}
        <span className="nowrap">
          PNG
          <span aria-hidden="true" className="slot slot-card">
            <img
              src={`${base}samples/netflix/end.webp`}
              alt=""
              width={432}
              height={768}
              loading="lazy"
            />
          </span>
          .
        </span>{' '}
        The code is open.
      </p>
      <div className="features-more">
        <p>Questions about files, handles or the video? The FAQ answers them.</p>
        <a href={`${base}faq/`}>Read the FAQ</a>
      </div>
    </section>
  )
}
