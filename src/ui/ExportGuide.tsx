import type { Vendor } from '../domain'
import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'

const base = import.meta.env.BASE_URL
const and = new Intl.ListFormat('en', { type: 'conjunction' })

// The order every list of services follows: the export vendors, then handle sources with a guide, then the rest.
export const worksWith = [
  ...vendors,
  ...handleSources.filter((s) => s.guide),
  ...handleSources.filter((s) => !s.guide),
]

export function GuideLinks({ sources }: { sources: { name: string; guide?: Vendor['guide'] }[] }) {
  const links = new Map(
    sources.map((s) => [
      s.name,
      s.guide ? (
        <a key={s.name} href={`${base}${s.guide}`}>
          {s.name}
        </a>
      ) : (
        s.name
      ),
    ]),
  )
  return and
    .formatToParts(sources.map((s) => s.name))
    .map((part) => (part.type === 'element' ? links.get(part.value) : part.value))
}

export function ExportGuide({ vendors }: { vendors: Vendor[] }) {
  return (
    <section id="how" className="how">
      <h2>Days, then seconds</h2>
      <p className="lede">
        Ask the service for a copy of your data. It lets you download the file when it's ready.
      </p>
      <ol className="stages" data-ui>
        <li>
          <span className="stage-time">Days</span>
          <div>
            <p>
              First, request your export. Follow the step-by-step guide for{' '}
              <GuideLinks sources={vendors} />.
            </p>
            <p>
              <GuideLinks sources={handleSources} /> don't need an export. Type your handle at the
              top of the page.
            </p>
          </div>
        </li>
        <li>
          <span className="stage-time">Seconds</span>
          <div>
            <p>
              Then drop your file in the box at the top of the page. Your guide says whether it's
              the ZIP or a CSV from inside it.
            </p>
          </div>
        </li>
        <li>
          <span className="stage-time">Seconds</span>
          <div>
            <p>Then watch the wrap, and save the MP4 or every card as a PNG.</p>
          </div>
        </li>
      </ol>
    </section>
  )
}
