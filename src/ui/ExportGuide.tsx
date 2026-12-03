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
        Ask the service for a copy. It lets you download the file when it's ready.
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
              <GuideLinks sources={handleSources} /> need no export: type your handle up top.
            </p>
          </div>
        </li>
        <li>
          <span className="stage-time">Seconds</span>
          <div>
            <p>Then drop the ZIP, or the file your service's guide names, up top.</p>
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
