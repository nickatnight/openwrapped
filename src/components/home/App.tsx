import { useEffect, useRef } from 'react'

import { ExportGuide, worksWith } from '@/components/guides/ExportGuide'
import { DocTitle } from '@/components/ui/DocTitle'
import { Loop, PauseLoops } from '@/components/ui/Loop'
import { vendors } from '@/lib/vendors'
import { year } from '@/lib/year'

import { DropZone } from './DropZone'
import { HandleForm } from './HandleForm'
import type { Hold } from './holds'
import { Showcase } from './Showcase'
import { useWraps } from './useWraps'
import { WrapSection } from './WrapSection'

const base = import.meta.env.BASE_URL

export default function App({ holds }: { holds: Hold[] }) {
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
          slot={<Loop src={`${base}samples/hero.mp4`} poster={`${base}samples/hero.webp`} />}
        />
        <p className="lede">
          Drop an export or type a handle, and this tab makes your video and cards. Files are never
          uploaded. <PauseLoops />
        </p>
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
        </div>
        <div className="hero-actions">
          <HandleForm busy={lookingUp} lookupError={lookupError} onLookup={addHandle} />
          <p className="privacy">
            A lookup sends only your handle and the year (for GitLab, also the account number GitLab
            gives your handle), and only to the site you pick. For Hacker News, that's HN Search,
            which Algolia runs.
          </p>
        </div>
      </section>
      <div ref={results} className="results">
        {wraps.map((w) => (
          <WrapSection key={`${w.sample ? 'sample ' : ''}${w.name}`} wrap={w} year={year} />
        ))}
      </div>
      <Showcase holds={holds} onSample={(name) => void addSample(name)} error={sampleError} />
      <ExportGuide vendors={vendors} />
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
