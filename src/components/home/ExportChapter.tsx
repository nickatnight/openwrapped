import type { ReactNode } from 'react'

import { GuideLinks } from '@/components/guides/GuideLinks'
import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'

const base = import.meta.env.BASE_URL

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
                <span className="visually-hidden">:</span> <span>{v.delivery}</span>
              </a>
            </li>
          ))}
        </ul>
        <p>
          <GuideLinks sources={handleSources} /> need no export. Type your handle at the top of the
          page.
        </p>
      </div>
    </section>
  )
}
