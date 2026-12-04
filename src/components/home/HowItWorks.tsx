import type { Hold } from './holds'
import { exportNames, handleNames } from './sources'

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
            <h3>Pick a source</h3>
            <p>
              Open a sample, type a {handleNames} handle, or drop a data export from {exportNames}.
            </p>
          </li>
          <li>
            <h3>Watch it play</h3>
            <p>Your browser makes the wrap on your device, and never uploads your files.</p>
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
