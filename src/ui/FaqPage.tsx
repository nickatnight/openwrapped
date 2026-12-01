import type { ReactNode } from 'react'

import { analyticsOn } from '../analytics'
import { year } from '../domain'
import { vendorNames as names } from '../vendors/names'

const base = import.meta.env.BASE_URL
const and = new Intl.ListFormat('en', { type: 'conjunction' }).format(names)
const or = new Intl.ListFormat('en', { type: 'disjunction' }).format(names)

const faq = (analyticsOn: boolean): { q: string; a: ReactNode }[] => [
  {
    q: 'What is OpenWrapped?',
    a: (
      <p>
        A web page that turns your {and} data exports into story slides about your {year}, and a
        video you can save and post. You drop the files on the page and the slides appear right
        below.
      </p>
    ),
  },
  {
    q: 'Which services work?',
    a: (
      <>
        <p>These, for now:</p>
        <div className="chips">
          <ul>
            {names.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      </>
    ),
  },
  {
    q: 'How do I get my data?',
    a: (
      <p>
        Ask the service for a copy of your data. It emails you a download link when the file is
        ready. The steps for each service are under <a href={`${base}#how`}>Get your data</a>. Drop
        the ZIP as it arrives. You don't need to unzip it.
      </p>
    ),
  },
  {
    q: 'Are my files uploaded anywhere?',
    a: (
      <>
        <p>
          No. Your browser reads the files in this tab and builds the slides and the video there.
          Nothing is sent to a server, and nothing is kept after you close the tab.
        </p>
        <p>
          The page's security policy also tells your browser to block connections to other servers
          {analyticsOn
            ? ", except Umami's page counter, which never gets your files or anything read from them."
            : '.'}
        </p>
      </>
    ),
  },
  {
    q: `Why only ${year}?`,
    a: (
      <p>
        OpenWrapped makes one wrap, for {year}. Your export holds your whole history, and the slides
        count only what happened in {year}.
      </p>
    ),
  },
  {
    q: 'Which browsers can make the video?',
    a: (
      <p>
        The slides work in any current browser. Saving the MP4 needs a browser that can encode video
        itself, which a recent Chrome, Edge or Safari can. A soundtrack also needs AAC or Opus audio
        encoding. If your browser can't do either, the page tells you when you try to save.
      </p>
    ),
  },
  {
    q: 'What does the analytics collect?',
    a: analyticsOn ? (
      <p>
        Page counts, with Umami Cloud: the page you opened and its title, the page you came from,
        your browser, operating system, device type, screen size, language and approximate location
        (country, region and city). It counts page views from one browser as one visitor for about a
        month, using a hash of your IP address and browser. It sets no cookies and doesn't store
        your IP address. It never gets your files, what's in them, their names, or which services
        you used. The <a href={`${base}privacy.html`}>privacy page</a> has the details and a box to
        opt out.
      </p>
    ) : (
      <p>
        Nothing. The site doesn't count your visits. The{' '}
        <a href={`${base}privacy.html`}>privacy page</a> lists everything it does with your data.
      </p>
    ),
  },
  {
    q: 'Is it free, and who makes it?',
    a: (
      <p>
        It's free and open source under the MIT license. It's an independent project, not affiliated
        with {or}.
      </p>
    ),
  },
]

export function FaqPage() {
  return (
    <main className="doc">
      <h1>Questions, answered.</h1>
      <p className="lede">What people ask before they drop a file in.</p>
      {faq(analyticsOn()).map(({ q, a }) => (
        <div key={q} className="qa">
          <h2>{q}</h2>
          <div>{a}</div>
        </div>
      ))}
    </main>
  )
}
