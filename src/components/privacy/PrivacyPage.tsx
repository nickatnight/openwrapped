import type { ComponentProps, ReactNode } from 'react'

import { ClipOnDemand, cardText, SampleCard, Section, WrapButton } from '@/components/guides/HowTo'
import { DocTitle } from '@/components/ui/DocTitle'
import { analyticsOn } from '@/lib/analytics'
import { notAffiliatedWith } from '@/lib/vendors/names'
import { slug } from '@/lib/vendors/samples'
import { year } from '@/lib/year'
import { optOutIds, optOutStatus } from '@/scripts/optOut'

import { ConnectSrc } from './ConnectSrc'
import { WhatLeaves } from './WhatLeaves'

// A lookup puts the handle in the address, so this says where the address goes from there.
function Kept({ name, address }: { name: string; address: string }) {
  return (
    <p>
      OpenWrapped doesn't store or count the {name}. When a lookup works, the page puts the {name}{' '}
      in its address, as in openwrapped.com/?{address}. Your browser's history keeps that address
      like any other. Opening that address again, or a link like it that someone shared, runs the
      lookup with no typing. It also sends the whole address, {name} included, to the host that
      serves openwrapped.com. Your browser may also remember what you type in forms, as on any site.
    </p>
  )
}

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

function MadeHere() {
  const cards = [
    ['Uber', 'Rides taken'],
    ['DoorDash', 'Top restaurants'],
    ['Hacker News', 'Stories'],
  ] as const
  return (
    <figure className="proof made-here">
      <ClipOnDemand name="Netflix" />
      {cards.map(([name, title]) => (
        <SampleCard
          key={name}
          name={name}
          file={slug(title)}
          alt={`A sample ${name} card: ${cardText(name, title)}`}
        />
      ))}
      <figcaption>A video and three cards, made in a browser tab from sample exports.</figcaption>
    </figure>
  )
}

type Part = {
  heading: string
  body: ReactNode
  proof?: ReactNode
  shape?: ComponentProps<typeof Section>['shape']
}

const contact: Part = {
  heading: 'Contact',
  body: <p>Write to {email} with any question about privacy on OpenWrapped.</p>,
}

// An array is a band: its sections side by side.
const counted: (Part | Part[])[] = [
  {
    heading: 'Analytics',
    body: (
      <>
        <p>
          OpenWrapped counts page views and four actions with Umami Cloud, run by the makers of the
          open-source Umami. It sets no cookies. The four actions are opening a sample, making a
          wrap from a handle, making one from a file, and saving one. Each action sends its name,
          such as "save", and nothing about your service, handle, file or result. For each page you
          open, and each action it counts, Umami receives:
        </p>
        <ul>
          <li>
            the page's path and title, such as <code>/how-to/uber/</code> when you open the Uber
            guide
          </li>
          <li>the page you came from</li>
          <li>your browser, operating system and device type</li>
          <li>your screen size and language</li>
          <li>your country, region and city, worked out from your IP address</li>
          <li>
            a visitor ID that Umami makes from a hash of your IP address and browser, so page views
            from one browser count as one visitor for about a month
          </li>
        </ul>
        <p>
          Umami doesn't store your IP address, and stores nothing on your device for the visitor ID.
          Read <a href="https://umami.is/privacy">Umami's privacy policy</a>. The counting script is
          served from this site, not from Umami. To stop being counted, untick Count my visits under
          Your choices, or turn on Do Not Track or Global Privacy Control in your browser.
        </p>
      </>
    ),
  },
  [
    {
      heading: 'Storage on your device',
      body: (
        <p>
          Nothing, unless you opt out. Then the page saves just one thing: the{' '}
          <code>umami.disabled</code> setting in this browser's local storage, so it stops counting
          you. It sets no cookies.
        </p>
      ),
    },
    { heading: 'Your choices', body: <OptOut /> },
    contact,
  ],
]

const uncounted: (Part | Part[])[] = [
  [
    {
      heading: 'Analytics',
      body: <p>None. Nothing on this site counts your visits.</p>,
      shape: 'statement',
    },
    {
      heading: 'Storage on your device',
      body: <p>Nothing. The site sets no cookies and keeps nothing in your browser's storage.</p>,
      shape: 'statement',
    },
  ],
  contact,
]

const part = ({ heading, body, proof, shape }: Part) => (
  <Section key={heading} heading={heading} proof={proof} shape={proof ? 'split' : shape}>
    {body}
  </Section>
)

export function PrivacyPage() {
  const counting = analyticsOn()
  const before: Part[] = [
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
            Your browser reads the files you drop, right in this tab. It never uploads them, and it
            makes the video and its cards on your device.
          </p>
          <p>Nothing from your files is stored. Close the tab and they're gone.</p>
          <p>
            The page's security policy tells your browser to block connections to all other servers.
            The only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs
            {counting
              ? " and Umami's page counter. No code on the page sends any of them your files, their names, what's in them, or which services you used."
              : ". No code on the page sends them your files, their names or what's in them."}
          </p>
        </>
      ),
    },
  ]
  const lookups: Part[] = [
    {
      heading: 'GitHub lookups',
      body: (
        <>
          <p>
            If you type a GitHub handle, your browser asks GitHub's public API (api.github.com)
            about that handle's public activity in {year}. The requests carry only the handle and
            the year. They carry no files and nothing read from them. GitHub sees your IP address
            and that the request came from OpenWrapped, as with any site that uses its API. Read{' '}
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
              GitHub's privacy statement
            </a>
            .
          </p>
          <Kept name="handle" address="github=octocat" />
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
            the username, the number GitLab gives the account, and the year. They carry no files,
            nothing read from them, and no cookies or sign-in. GitLab sees your IP address and that
            the request came from OpenWrapped, as with any site that uses its API. Read{' '}
            <a href="https://about.gitlab.com/privacy/">GitLab's privacy statement</a>.
          </p>
          <Kept name="username" address="gitlab=tanuki" />
        </>
      ),
    },
    {
      heading: 'Hacker News lookups',
      body: (
        <>
          <p>
            If you pick Hacker News and type a username, your browser asks Hacker News Search
            (hn.algolia.com) for that username's stories and comments in {year}. Algolia runs Hacker
            News Search for Hacker News. The requests carry only the username and the start and end
            of the year. They carry no files, nothing read from them, and no cookies or sign-in.
            Algolia sees your IP address and that the request came from OpenWrapped, as with any
            site that uses its API. Read{' '}
            <a href="https://www.algolia.com/policies/privacy">Algolia's privacy policy</a>.
          </p>
          <Kept name="username" address="hackernews=dang" />
        </>
      ),
    },
    {
      heading: 'Bluesky lookups',
      body: (
        <>
          <p>
            If you pick Bluesky and type a handle, your browser asks Bluesky's public AppView
            (public.api.bsky.app) for that account's feed. Bluesky Social PBC runs it. The browser
            reads the feed page by page until it reaches {year - 1}, in at most 20 requests. The
            requests carry only the handle, the kind of feed, the page size and the page marker
            Bluesky sent back. They carry no files, nothing read from them, and no cookies or
            sign-in. Bluesky sees your IP address and that the request came from OpenWrapped, as
            with any site that uses its API. Read{' '}
            <a href="https://bsky.social/about/support/privacy-policy">Bluesky's privacy policy</a>.
          </p>
          <Kept name="handle" address="bluesky=name.bsky.social" />
        </>
      ),
    },
  ]
  return (
    <main className="doc">
      <div className="doc-hero">
        <DocTitle lines={['Privacy']} />
        <p className="lede">
          {counting
            ? 'Your files never leave your browser. The site counts page views and four actions, with no cookies.'
            : 'Your files never leave your browser, and nothing on this site tracks you.'}
        </p>
        <div className="doc-hero-actions">
          <WrapButton />
        </div>
      </div>
      {before.map(part)}
      <div className="band">{lookups.map(part)}</div>
      {(counting ? counted : uncounted).map((p) =>
        Array.isArray(p) ? (
          <div className="band" key={p[0]?.heading}>
            {p.map(part)}
          </div>
        ) : (
          part(p)
        ),
      )}
      <p className="updated">Last updated 2 December 2026</p>
    </main>
  )
}
