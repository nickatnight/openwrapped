import { useEffect, useRef } from 'react'

import { year } from '../domain'
import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'
import { DocTitle } from './DocTitle'
import { DropZone } from './DropZone'
import { ExportGuide } from './ExportGuide'
import { HandleForm } from './HandleForm'
import { Loop, PauseLoops } from './Loop'
import { Showcase } from './Showcase'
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
            <Loop
              src={`${import.meta.env.BASE_URL}samples/hero.mp4`}
              poster={`${import.meta.env.BASE_URL}samples/hero.webp`}
              width={432}
              height={768}
            />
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
        </div>
      </section>
      <div ref={results} className="results">
        {wraps.map((w) => (
          <WrapSection key={`${w.sample ? 'sample ' : ''}${w.name}`} wrap={w} year={year} />
        ))}
      </div>
      <Showcase onSample={(name) => void addSample(name)} error={sampleError} />
      <ExportGuide vendors={vendors} />
      <Features />
    </main>
  )
}

// One statement does the work of a feature grid: each sentence makes one claim, and a small picture of the thing it
// names follows the noun. The pictures repeat the words, so screen readers skip them; their words are CSS content.
function Features() {
  const base = import.meta.env.BASE_URL
  return (
    <section className="features">
      <h2 className="visually-hidden">What you get</h2>
      <p className="statement">
        Your files open in this tab
        <span aria-hidden="true" className="slot slot-drop" /> and stay there. You get an MP4
        <span aria-hidden="true" className="slot">
          <img src={`${base}samples/hero.webp`} alt="" width={432} height={768} />
        </span>{' '}
        and every card as a PNG
        <span aria-hidden="true" className="slot">
          <img
            src={`${base}samples/netflix/end.webp`}
            alt=""
            width={432}
            height={768}
            loading="lazy"
          />
        </span>
        . The code is open
        <span aria-hidden="true" className="slot slot-fork" />.
      </p>
      <div className="features-more">
        <p>Questions about files, handles or the video? The FAQ answers them.</p>
        <a href={`${base}faq/`}>Read the FAQ</a>
      </div>
    </section>
  )
}
