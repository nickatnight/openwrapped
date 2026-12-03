import type { ReactNode } from 'react'

import { analyticsOn } from '../analytics'
import { year } from '../domain'
import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'
import { notAffiliatedWith, sourceNames, vendorNames } from '../vendors/names'
import { GuideLinks } from './ExportGuide'

const base = import.meta.env.BASE_URL
const and = new Intl.ListFormat('en', { type: 'conjunction' }).format(vendorNames)

const faq = (analyticsOn: boolean): { q: string; a: ReactNode }[] => [
  {
    q: 'What is OpenWrapped?',
    a: (
      <p>
        A web page that turns your {and} data exports, or your public GitHub, GitLab, Hacker News or
        Bluesky activity, into a video about your {year} that you can save and post, and its cards
        as PNG images. You drop the files on the page, or type your handle, and the video appears
        right below.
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
            {sourceNames.map((n) => (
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
        Ask the service for a copy of your data. It lets you download the file when it's ready. The
        guides for <GuideLinks sources={vendors} /> show where to ask and which file to drop.{' '}
        <GuideLinks sources={handleSources} /> need no export: type your handle.
      </p>
    ),
  },
  {
    q: 'How does the GitHub wrap work?',
    a: (
      <>
        <p>
          Type your handle under the drop zone. Your browser asks GitHub's public API about your{' '}
          {year}: commits, pull requests and issues. There's no sign-in and no token, so only public
          activity counts.
        </p>
        <p>
          Commits come from GitHub's commit search. It reads only the default branches of public
          repositories, and it counts a commit again in every fork or mirror that has it. So your
          count can differ from the contribution graph on your profile either way, and can be far
          higher. With more than 500 commits in the year, the top repos and the timing cards come
          from your latest 500.
        </p>
        <p>
          GitHub allows signed-out visitors 10 searches a minute, and a lookup uses 4 to 8, so
          that's one or two lookups a minute. If you hit the limit, wait a minute and try again.
        </p>
      </>
    ),
  },
  {
    q: 'How does the GitLab wrap work?',
    a: (
      <>
        <p>
          Pick GitLab under the drop zone and type your username. Your browser asks GitLab's public
          API about your {year}: pushes, merge requests and issues you opened, and the names of the
          projects you worked on. Only gitlab.com accounts work, not self-managed GitLab. There's no
          sign-in and no token, so only public activity counts, and a private profile shows none.
        </p>
        <p>
          Commits are counted from your pushes, so the count holds every commit a push carried,
          including ones others wrote that you merged or rebased in. With 500 or more pushes in the
          year, the cards come from your latest 500 pushes.
        </p>
        <p>
          GitLab limits how much signed-out visitors can ask from one IP address each hour. A lookup
          takes 5 requests for most people and up to 14 for a very busy year. If you hit the limit,
          try again later.
        </p>
      </>
    ),
  },
  {
    q: 'How does the Hacker News wrap work?',
    a: (
      <>
        <p>
          Pick Hacker News under the drop zone and type your username, with the same capitals as on
          your profile. Your browser asks Hacker News Search, which Algolia runs for Hacker News,
          for your stories and comments in {year}. There's no sign-in. It reads each story's title,
          points and time, and only the time of each comment, never the text. The{' '}
          <a href={`${base}how-to/hacker-news/`}>Hacker News guide</a> has the details.
        </p>
        <p>
          The counts are what HN Search has indexed, which leaves out dead and deleted posts, so
          they can differ a little from your profile. With more than 5,000 stories or comments in
          the year, the points, the top story and the timing cards come from your latest 5,000 of
          each.
        </p>
        <p>
          HN Search allows 10,000 requests an hour from one IP address, and a lookup takes 2 for
          most people. If you hit the limit, try again later.
        </p>
      </>
    ),
  },
  {
    q: 'How does the Bluesky wrap work?',
    a: (
      <>
        <p>
          Pick Bluesky under the drop zone and type your full handle, such as name.bsky.social or
          your own domain. Your browser asks Bluesky's public AppView at public.api.bsky.app, which
          Bluesky Social PBC runs, for your feed. There's no sign-in. It reads your public posts and
          replies from {year}: their text, time, hashtags, likes and reposts. Reposts of other
          people's posts are left out. The <a href={`${base}how-to/bluesky/`}>Bluesky guide</a> has
          the details.
        </p>
        <p>
          Likes and reposts are counted as of today. Bluesky can't be asked for one year, so the
          lookup reads your feed back from today, 100 items a request and at most 20 requests. Past
          that, the counts say "at least". If you turned on Bluesky's setting that discourages apps
          from showing your account to logged-out users, there's no wrap.
        </p>
      </>
    ),
  },
  {
    q: 'Are my files uploaded anywhere?',
    a: (
      <>
        <p>
          No. Your browser reads the files in this tab and builds the video and its cards there.
          Nothing from your files is sent to a server, and nothing is kept after you close the tab.
          A lookup sends the handle you type to the one service you picked: GitHub, GitLab, Bluesky,
          or Hacker News Search, which Algolia runs. That service sees your IP address and that the
          request came from OpenWrapped, as with any site that uses its API.
        </p>
        <p>
          The page's security policy also tells your browser to block connections to other servers
          {analyticsOn
            ? ", except the GitHub, GitLab, Hacker News Search and Bluesky APIs and Umami's page counter, which never get your files or anything read from them."
            : ', except the GitHub, GitLab, Hacker News Search and Bluesky APIs, which never get your files or anything read from them.'}
        </p>
      </>
    ),
  },
  {
    q: `Why only ${year}?`,
    a: (
      <p>
        OpenWrapped makes one wrap, for {year}. Your export holds your whole history, and the wrap
        counts only what happened in {year}.
      </p>
    ),
  },
  {
    q: 'Which browsers can make the video?',
    a: (
      <p>
        The preview and the cards work in any current browser. Saving the MP4 needs a browser that
        can encode video itself, which a recent Chrome, Edge or Safari can. A soundtrack also needs
        AAC or Opus audio encoding. If your browser can't do either, the page tells you when you try
        to save.
      </p>
    ),
  },
  {
    q: 'What does the analytics collect?',
    a: analyticsOn ? (
      <p>
        Page counts, with Umami Cloud: the page you opened and its title, the page you came from,
        your browser, operating system, device type, screen size, language and approximate location
        (country, region and city). A how-to guide counts like any page, so opening one records its
        path, such as <code>/how-to/uber/</code> for the Uber guide. It counts page views from one
        browser as one visitor for about a month, using a hash of your IP address and browser. It
        sets no cookies and doesn't store your IP address. It never gets your files, what's in them
        or their names. The <a href={`${base}privacy/`}>privacy page</a> has the details and a box
        to opt out.
      </p>
    ) : (
      <p>
        Nothing. The site doesn't count your visits. The{' '}
        <a href={`${base}privacy/`}>privacy page</a> lists everything it does with your data.
      </p>
    ),
  },
  {
    q: 'Is it free, and who makes it?',
    a: (
      <p>
        It's free and open source under the MIT license. It's an independent project, not affiliated
        with {notAffiliatedWith}. Wrapped® is a registered trademark of Spotify AB.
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
