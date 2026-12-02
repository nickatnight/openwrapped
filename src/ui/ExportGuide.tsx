import type { Vendor } from '../domain'
import { handleSources } from '../vendors/handles'

const base = import.meta.env.BASE_URL
const and = new Intl.ListFormat('en', { type: 'conjunction' })

/** The names as an English list, each source with a guide linked to it. */
export function GuideLinks({ vendors }: { vendors: { name: string; guide?: Vendor['guide'] }[] }) {
  const links = new Map(
    vendors.map((v) => [
      v.name,
      v.guide ? (
        <a key={v.name} href={`${base}${v.guide}`}>
          {v.name}
        </a>
      ) : (
        v.name
      ),
    ]),
  )
  return and
    .formatToParts(vendors.map((v) => v.name))
    .map((part) => (part.type === 'element' ? links.get(part.value) : part.value))
}

export function ExportGuide({ vendors }: { vendors: Vendor[] }) {
  return (
    <section id="how" className="how">
      <h2>Don't have your data yet?</h2>
      <p className="lede">
        Ask the service for a copy. It lets you download the file when it's ready.
      </p>
      <ol className="steps">
        <li>
          <h3>Request your export</h3>
          <p>
            Follow the step-by-step guide for <GuideLinks vendors={vendors} />.
          </p>
          <p>
            <GuideLinks vendors={handleSources} /> need no export: type your handle under the drop
            zone.
          </p>
        </li>
        <li>
          <h3>Drop the file up top</h3>
          <p>The ZIP, or the CSV your service's guide names.</p>
        </li>
        <li>
          <h3>Get a video and its cards</h3>
          <p>Save the MP4, or download every card as a PNG, and post them wherever you like.</p>
        </li>
      </ol>
    </section>
  )
}
