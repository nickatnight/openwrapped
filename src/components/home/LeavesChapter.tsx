import type { ReactNode } from 'react'

import { leaves } from '@/components/privacy/leaves'
import { analyticsOn } from '@/lib/analytics'

const base = import.meta.env.BASE_URL
const where = (to: string | undefined) =>
  to === undefined ? 'Nowhere' : to.replace(/^the /, 'The ')

// The Privacy page's What leaves this tab, as a table; children is the sample button and its error.
export function LeavesChapter({ children }: { children: ReactNode }) {
  return (
    <section id="leaves" className="chapter lavender promise">
      <div>
        <h2>What leaves this tab</h2>
        <p>
          You never upload your history here. Your browser reads the file and makes the video
          itself, on your device.
        </p>
        <p>
          <a href={`${base}privacy/`}>Read the privacy page</a>
        </p>
      </div>
      <table>
        <caption className="visually-hidden">What each action sends, and where</caption>
        <thead>
          <tr>
            <th scope="col">When you</th>
            <th scope="col">What leaves your browser</th>
            <th scope="col">Where it goes</th>
          </tr>
        </thead>
        <tbody>
          {leaves(analyticsOn()).map(({ value, action, what, to, more }) => (
            <tr key={value}>
              <th scope="row">{action}</th>
              <td>{[to ? `${what}.` : what, more].filter(Boolean).join(' ')}</td>
              <td>{where(to)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="more">{children}</div>
    </section>
  )
}
