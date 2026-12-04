import type { ReactNode } from 'react'

import { cells, leaves } from '@/components/ui/leaves'
import { analyticsOn } from '@/lib/analytics'

const base = import.meta.env.BASE_URL

export function LeavesChapter({ children }: { children: ReactNode }) {
  return (
    <section id="leaves" className="chapter lavender promise">
      <div>
        <h2>What leaves this tab</h2>
        <p>
          You never upload your history here. Your browser reads your export and makes the video and
          cards on your device.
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
          {leaves(analyticsOn()).map((leave) => {
            const [what, where] = cells(leave)
            return (
              <tr key={leave.value}>
                <th scope="row">{leave.action}</th>
                <td>{what}</td>
                <td>{where}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="more">{children}</div>
    </section>
  )
}
