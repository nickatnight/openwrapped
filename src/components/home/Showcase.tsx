import { useState } from 'react'

import type { Hold } from './holds'
import { SampleLabels } from './SteadyWidthLabels'

export function Showcase({
  holds,
  onSample,
  error,
  busy = false,
}: {
  holds: Hold[]
  onSample: (name: string) => void
  error: string
  busy?: boolean
}) {
  const [picked, setPicked] = useState(holds[0]?.name)
  const hold = holds.find((h) => h.name === picked)
  return (
    <section className="chapter pink holds">
      <h2>What's in a wrap</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (hold) onSample(hold.name)
        }}
      >
        <fieldset className="holds-pick">
          <legend className="visually-hidden">Pick a service</legend>
          {holds.map((h) => (
            <label key={h.name}>
              <input
                type="radio"
                name="service"
                value={h.name}
                checked={h.name === picked}
                onChange={() => setPicked(h.name)}
                className="visually-hidden"
              />
              {h.name}
            </label>
          ))}
        </fieldset>
        {hold && (
          <div className="hold">
            <ol aria-label={`The slides of a sample ${hold.name} wrap`}>
              {hold.slides.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ol>
            <div className="hold-cards">
              {hold.pictures.map(([src, alt]) => (
                <img
                  key={src}
                  src={src}
                  alt={alt}
                  width={432}
                  height={768}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
          </div>
        )}
        <div className="holds-play">
          <p>
            Your wrap gets a Busiest day slide if you watched, rode, ordered, attended, committed,
            pushed or posted at least three times in one day. It gets a Longest streak slide if you
            did it on three days in a row. Want to see a wrap first? You don't need a file.
          </p>
          <button type="submit" className="button primary" aria-busy={busy || undefined}>
            <SampleLabels busy={busy} />
          </button>
          {error && (
            <p role="alert" className="callout callout-error">
              {error}
            </p>
          )}
        </div>
      </form>
    </section>
  )
}
