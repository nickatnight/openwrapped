import type { ReactNode } from 'react'

import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'

const base = import.meta.env.BASE_URL
const handles = new Intl.ListFormat('en', { type: 'conjunction' }).format(
  handleSources.map((s) => s.name),
)
// The wait each guide gives for its export.
const waits: Record<string, string> = {
  Netflix: 'Up to 30 days',
  Uber: "Download Your Data, in Uber's Privacy Center",
  DoorDash: "Emailed when it's ready",
  Eventbrite: "A ZIP, emailed when it's ready",
}

export function ExportChapter({ children }: { children: ReactNode }) {
  return (
    <section id="export" className="chapter mint export-chapter">
      <div>
        <h2>Have a data export?</h2>
        <p>Drop the ZIP or CSV your service sent you. Your browser reads it on your device.</p>
        {children}
      </div>
      <div className="guides">
        <h3>No export yet? Ask for it today.</h3>
        <p>Each guide shows where to ask, and which file to drop.</p>
        <ul>
          {vendors.map((v) => (
            <li key={v.name}>
              <a href={`${base}${v.guide}`}>
                <b>{v.name}</b>
                <span>{waits[v.name]}</span>
              </a>
            </li>
          ))}
        </ul>
        <p>
          {handles} need no export: type your handle at the top of the page.{' '}
          {handleSources
            .filter((s) => s.guide)
            .map((s) => (
              <a key={s.name} href={`${base}${s.guide}`}>
                {s.name} guide
              </a>
            ))}
        </p>
      </div>
    </section>
  )
}
