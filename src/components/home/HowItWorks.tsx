import type { Hold } from './holds'
import { exportNames, handleNames } from './sources'

// The last card of each of these samples, from the showcase's build-time data.
const ends = [
  ['Uber', 'The last card sums up your year.'],
  ['Hacker News', 'Each card saves as a PNG to post.'],
] as const

export function HowItWorks({ holds }: { holds: Hold[] }) {
  return (
    <section className="chapter butter how-it-works">
      <div>
        <h2>How it works</h2>
        <ol className="steps">
          <li>
            <h3>Pick where your year lives</h3>
            <p>
              A sample, a {handleNames} handle, or a data export from {exportNames}.
            </p>
          </li>
          <li>
            <h3>Watch it play</h3>
            <p>
              This tab makes your wrap on your device. Nothing is uploaded, and no server waits.
            </p>
          </li>
          <li>
            <h3>Save it and share it</h3>
            <p>Download the MP4 for stories and reels, and a PNG of each card for anywhere else.</p>
          </li>
        </ol>
      </div>
      <div className="pair">
        {ends.map(([name, caption]) => {
          const end = holds.find((h) => h.name === name)?.pictures[1]
          return (
            end && (
              <figure key={name}>
                <img
                  src={end[0]}
                  alt={end[1]}
                  width={432}
                  height={768}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>{caption}</figcaption>
              </figure>
            )
          )
        })}
      </div>
    </section>
  )
}
