import type { ReactNode } from 'react'

import { analyticsOn } from '../analytics'
import { year } from '../domain'
import { optOutIds, optOutStatus } from '../optOut'
import { sourceNames } from '../vendors/names'

const email = <a href="mailto:support@openwrapped.com">support@openwrapped.com</a>
const or = new Intl.ListFormat('en', { type: 'disjunction' }).format(sourceNames)

function OptOut() {
  return (
    <>
      <noscript>
        <p>
          Scripts are off in this browser, so your visits are never counted. There is nothing to
          change.
        </p>
      </noscript>
      <p id={optOutIds.signal} hidden>
        Your browser asks sites not to track you (Do Not Track or Global Privacy Control), so your
        visits are never counted. There is nothing to change.
      </p>
      <div id={optOutIds.choice} className="choice">
        <label>
          <input id={optOutIds.box} type="checkbox" defaultChecked />
          Count my visits
        </label>
      </div>
      <p id={optOutIds.status}>{optOutStatus(false)}</p>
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
          <li>
            the page's path and title, counted like any page's, so opening a how-to guide records
            that guide's path, such as <code>/how-to/uber/</code>
          </li>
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
            video and its cards are made on your device.
          </p>
          <p>Nothing from your files is stored. Close the tab and they're gone.</p>
          <p>
            The page's security policy tells your browser to block connections to other servers
            {counting
              ? ", except the GitHub, GitLab, Hacker News Search and Bluesky APIs and Umami's page counter, and no code on the page sends any of them your files, their names, what's in them, or which services you used."
              : ", except the GitHub, GitLab, Hacker News Search and Bluesky APIs, and no code on the page sends them your files, their names or what's in them."}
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
    {
      heading: 'GitLab lookups',
      body: (
        <>
          <p>
            If you pick GitLab and type a username, your browser asks GitLab's public API
            (gitlab.com) for that account and its public activity in {year}. The requests carry only
            the username, the number GitLab gives the account, and the year: no files, nothing read
            from them, and no cookies or sign-in. GitLab sees your IP address and that the request
            came from OpenWrapped, as with any site that uses its API. Read{' '}
            <a href="https://about.gitlab.com/privacy/">GitLab's privacy statement</a>.
          </p>
          <p>
            OpenWrapped doesn't store or count the username. Your browser may remember what you type
            in forms, as on any site.
          </p>
        </>
      ),
    },
    {
      heading: 'Hacker News lookups',
      body: (
        <>
          <p>
            If you pick Hacker News and type a username, your browser asks Hacker News Search
            (hn.algolia.com), which Algolia runs for Hacker News, for that username's stories and
            comments in {year}. The requests carry only the username and the start and end of the
            year: no files, nothing read from them, and no cookies or sign-in. Algolia sees your IP
            address and that the request came from OpenWrapped, as with any site that uses its API.
            Read <a href="https://www.algolia.com/policies/privacy">Algolia's privacy policy</a>.
          </p>
          <p>
            OpenWrapped doesn't store or count the username. Your browser may remember what you type
            in forms, as on any site.
          </p>
        </>
      ),
    },
    {
      heading: 'Bluesky lookups',
      body: (
        <>
          <p>
            If you pick Bluesky and type a handle, your browser asks Bluesky's public AppView
            (public.api.bsky.app), which Bluesky Social PBC runs, for that account's feed, page by
            page, until it reaches {year - 1}, in at most 20 requests. The requests carry only the
            handle, the kind of feed and page size, and the page marker Bluesky sent back: no files,
            nothing read from them, and no cookies or sign-in. Bluesky sees your IP address and that
            the request came from OpenWrapped, as with any site that uses its API. Read{' '}
            <a href="https://bsky.social/about/support/privacy-policy">Bluesky's privacy policy</a>.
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
      <p className="updated">Last updated 2 December 2026</p>
      {sections.map(({ heading, body }) => (
        <div key={heading} className="qa">
          <h2>{heading}</h2>
          <div>{body}</div>
        </div>
      ))}
    </main>
  )
}
