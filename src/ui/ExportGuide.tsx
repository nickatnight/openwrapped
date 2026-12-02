import type { Vendor } from '../domain'
import { handleSources } from '../vendors/handles'

export function ExportGuide({ vendors }: { vendors: Vendor[] }) {
  return (
    <section id="how" className="how">
      <h2>Don't have your data yet?</h2>
      <p className="lede">
        Ask the service for a copy. It emails you a download link when the file is ready.
      </p>
      <ol className="steps">
        <li>
          <h3>Request your export</h3>
          <p>Follow the steps for your service below.</p>
        </li>
        <li>
          <h3>Drop the file up top</h3>
          <p>The ZIP, or the CSV your service's card names below.</p>
        </li>
        <li>
          <h3>Get a video and its cards</h3>
          <p>Save the MP4, or download every card as a PNG, and post them wherever you like.</p>
        </li>
      </ol>
      <ul className="vendors">
        {vendors.map((v) => (
          <li key={v.name}>
            <h3>{v.name}</h3>
            <p>
              {v.how
                .split('/')
                .flatMap((part, i) => (i ? ['/', <wbr key={part} />, part] : [part]))}
            </p>
          </li>
        ))}
        {handleSources.map((s) => (
          <li key={s.name}>
            <h3>{s.name}</h3>
            <p>Nothing to export. Pick {s.name} and type your handle under the drop zone.</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
