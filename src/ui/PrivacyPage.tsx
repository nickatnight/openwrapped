import type { ReactNode } from 'react'

import { analyticsOn } from '../analytics'
import { year } from '../domain'
import { optOutIds, optOutStatus } from '../optOut'
import { notAffiliatedWith } from '../vendors/names'
import { ConnectSrc } from './ConnectSrc'
import { DocTitle } from './DocTitle'
import { Clip, cardText, SampleCard, Section, WrapButton } from './HowTo'

const email = <a href="mailto:support@openwrapped.com">support@openwrapped.com</a>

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

/** Pick what you do on the site; the rows of the page's own policy that it uses light up (CSS only). */
function WhatLeaves({ counting }: { counting: boolean }) {
  const actions = [
    [
      'file',
      'Drop a file',
      'Nothing. Your browser reads it here and makes the video and cards here.',
    ],
    ['github', 'Look up a GitHub handle', 'The handle and the year, to api.github.com.'],
    [
      'gitlab',
      'Look up a GitLab username',
      'The username, its account number and the year, to gitlab.com.',
    ],
    [
      'hackernews',
      'Look up a Hacker News username',
      "The username and the year's start and end, to hn.algolia.com.",
    ],
    [
      'umami',
      'Open a page',
      counting
        ? 'Which page, the one you came from, your browser, system, device, screen, language and rough location, to the page counter.'
        : 'Nothing. No page on this site is counted.',
    ],
  ] as const
  return (
    <fieldset className="leaves">
      <legend className="visually-hidden">Pick what you do on the site</legend>
      {actions.map(([value, action, answer], i) => (
        <label key={value}>
          <input
            type="radio"
            name="leaves"
            value={value}
            className="visually-hidden"
            defaultChecked={i === 0}
          />
          <span className="action">{action}</span>
          <span className="answer">{answer}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** What a sample wrap made in a tab looks like: a clip of its video and three of its cards. */
function MadeHere() {
  const cards = [
    ['Uber', 'Rides taken', 'rides-taken'],
    ['DoorDash', 'Top restaurants', 'top-restaurants'],
    ['Hacker News', 'Stories', 'stories'],
  ] as const
  return (
    <figure className="proof made-here">
      <Clip name="Netflix" />
      {cards.map(([name, title, file]) => (
        <SampleCard
          key={name}
          name={name}
          file={file}
          alt={`A sample ${name} card: ${cardText(name, title)}`}
        />
      ))}
      <figcaption>
        Made in a tab from sample exports: a clip of the video and three cards.
      </figcaption>
    </figure>
  )
}

type Part = { heading: string; body: ReactNode; proof?: ReactNode }

const counted: Part[] = [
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

const uncounted: Part[] = [
  { heading: 'Analytics', body: <p>None. Nothing on this site counts your visits.</p> },
  {
    heading: 'Storage on your device',
    body: <p>Nothing. The site sets no cookies and keeps nothing in your browser's storage.</p>,
  },
]

export function PrivacyPage() {
  const counting = analyticsOn()
  const sections: Part[] = [
    {
      heading: 'What leaves this tab',
      body: <WhatLeaves counting={counting} />,
      proof: <ConnectSrc />,
    },
    {
      heading: 'Who runs OpenWrapped',
      body: (
        <p>
          OpenWrapped is an independent open-source project, not affiliated with {notAffiliatedWith}
          . Wrapped® is a registered trademark of Spotify AB. Questions about this page or your data
          go to {email}.
        </p>
      ),
    },
    {
      heading: 'Your files',
      proof: <MadeHere />,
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
              ? ", except the GitHub, GitLab and Hacker News Search APIs and Umami's page counter, and no code on the page sends any of them your files, their names, what's in them, or which services you used."
              : ", except the GitHub, GitLab and Hacker News Search APIs, and no code on the page sends them your files, their names or what's in them."}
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
    ...(counting ? counted : uncounted),
    {
      heading: 'Contact',
      body: <p>Write to {email} with any question about privacy on OpenWrapped.</p>,
    },
  ]
  return (
    <main className="doc">
      <div className="doc-hero">
        <DocTitle lines={['Privacy']} />
        <p className="lede">
          {counting
            ? 'Your files never leave your browser. The site counts page views, with no cookies.'
            : 'Your files never leave your browser, and nothing on this site tracks you.'}
        </p>
        <WrapButton />
      </div>
      {sections.map(({ heading, body, proof }) => (
        <Section key={heading} heading={heading} proof={proof} shape={proof ? 'split' : undefined}>
          {body}
        </Section>
      ))}
      <p className="updated">Last updated 2 December 2026</p>
    </main>
  )
}
