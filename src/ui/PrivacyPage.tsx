import { type ReactNode, useState } from 'react'

import { analyticsOn, optedOut, privacySignal, trySaveOptOut } from '../analytics'
import { year } from '../domain'
import { sourceNames } from '../vendors/names'

const email = <a href="mailto:support@openwrapped.com">support@openwrapped.com</a>
const or = new Intl.ListFormat('en', { type: 'disjunction' }).format(sourceNames)

function OptOut() {
  const [out, setOut] = useState(optedOut)
  const [saved, setSaved] = useState(true)
  if (privacySignal())
    return (
      <p>
        Your browser asks sites not to track you (Do Not Track or Global Privacy Control), so your
        visits are never counted. There is nothing to change.
      </p>
    )
  const optOut = (next: boolean) => {
    setSaved(trySaveOptOut(next))
    setOut(next)
  }
  return (
    <>
      <div className="choice">
        <label>
          <input type="checkbox" checked={!out} onChange={(e) => optOut(!e.target.checked)} />
          Count my visits
        </label>
      </div>
      <p role="status">
        {!saved
          ? "Your browser couldn't save this, so it only lasts until you leave this page."
          : out
            ? "You're opted out. This browser won't be counted."
            : 'This browser is counted, with no cookies. Untick the box to stop.'}
      </p>
    </>
  )
}

type Section = { heading: string; body: ReactNode }

const counted: Section[] = [
  {
    heading: 'Analytics',
    body: (
      <>
        <p>
          OpenWrapped counts page views with Umami Cloud, run by the makers of the open-source
          Umami. It sets no cookies and counts page views only. For each page you open, Umami
          receives:
        </p>
        <ul>
          <li>the page's path and title</li>
          <li>the page you came from</li>
          <li>your browser, operating system and device type</li>
          <li>your screen size and language</li>
          <li>your country, region and city, worked out from your IP address</li>
          <li>
            a visitor ID Umami works out from a hash of your IP address and browser, so page views
            from one browser count as one visitor for about a month; nothing for it is stored on
            your device
          </li>
        </ul>
        <p>
          Umami doesn't store your IP address. Read{' '}
          <a href="https://umami.is/privacy">Umami's privacy policy</a>. The counting script is
          served from this site, not from Umami. To stop being counted, untick Count my visits under
          Your choices, or turn on Do Not Track or Global Privacy Control in your browser.
        </p>
      </>
    ),
  },
  {
    heading: 'Storage on your device',
    body: (
      <p>
        One flag, and only if you opt out: <code>umami.disabled</code> in this browser's local
        storage, so the page stops counting you. No cookies.
      </p>
    ),
  },
  { heading: 'Your choices', body: <OptOut /> },
]

const uncounted: Section[] = [
  { heading: 'Analytics', body: <p>None. Nothing on this site counts your visits.</p> },
  {
    heading: 'Storage on your device',
    body: <p>Nothing. The site sets no cookies and keeps nothing in your browser's storage.</p>,
  },
]

export function PrivacyPage() {
  const counting = analyticsOn()
  const sections: Section[] = [
    {
      heading: 'Who runs OpenWrapped',
      body: (
        <p>
          OpenWrapped is an independent open-source project, not affiliated with {or}. Questions
          about this page or your data go to {email}.
        </p>
      ),
    },
    {
      heading: 'Your files',
      body: (
        <>
          <p>
            Your browser reads the files you drop, in this tab. They are never uploaded, and the
            slides and the video are made on your device.
          </p>
          <p>Nothing from your files is stored. Close the tab and they're gone.</p>
          <p>
            The page's security policy tells your browser to block connections to other servers
            {counting
              ? ", except GitHub's API and Umami's page counter, and no code on the page sends either of them your files, their names, what's in them, or which services you used."
              : ", except GitHub's API, and no code on the page sends it your files, their names or what's in them."}
          </p>
        </>
      ),
    },
    {
      heading: 'GitHub lookups',
      body: (
        <>
          <p>
            If you type a GitHub handle, your browser asks GitHub's public API (api.github.com)
            about that handle's public activity in {year}. The requests carry only the handle and
            the year: no files and nothing read from them. GitHub sees your IP address and that the
            request came from OpenWrapped, as with any site that uses its API. Read{' '}
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
              GitHub's privacy statement
            </a>
            .
          </p>
          <p>
            OpenWrapped doesn't store or count the handle. Your browser may remember what you type
            in forms, as on any site.
          </p>
        </>
      ),
    },
    ...(counting ? counted : uncounted),
    {
      heading: 'Contact',
      body: <p>Write to {email} with any question about privacy on OpenWrapped.</p>,
    },
  ]
  return (
    <main className="doc">
      <h1>Privacy</h1>
      <p className="lede">
        {counting
          ? 'Your files never leave your browser. The site counts page views, with no cookies.'
          : 'Your files never leave your browser, and nothing on this site tracks you.'}
      </p>
      <p className="updated">Last updated 1 December 2026</p>
      {sections.map(({ heading, body }) => (
        <div key={heading} className="qa">
          <h2>{heading}</h2>
          <div>{body}</div>
        </div>
      ))}
    </main>
  )
}
