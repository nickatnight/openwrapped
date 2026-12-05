import type { ComponentProps, ReactNode } from 'react'

import { GuideLinks } from '@/components/guides/GuideLinks'
import {
  Clip,
  cardText,
  EndFrame,
  SampleCard,
  Section,
  WrapButton,
} from '@/components/guides/HowTo'
import { ConnectSrc } from '@/components/privacy/ConnectSrc'
import { WhatLeaves } from '@/components/privacy/WhatLeaves'
import { DocTitle } from '@/components/ui/DocTitle'
import { PauseLoops } from '@/components/ui/Loop'
import { analyticsOn } from '@/lib/analytics'
import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'
import { notAffiliatedWith, vendorNames } from '@/lib/vendors/names'
import { type SampleName, slug } from '@/lib/vendors/samples'
import { year } from '@/lib/year'

const base = import.meta.env.BASE_URL
const and = new Intl.ListFormat('en', { type: 'conjunction' }).format(vendorNames)

function Card({ name, title }: { name: SampleName; title: string }) {
  return (
    <figure className="proof">
      <SampleCard name={name} file={slug(title)} alt={cardText(name, title)} />
      <figcaption>
        A sample {name} wrap: the {title} card.
      </figcaption>
    </figure>
  )
}

const guided: SampleName[] = ['Netflix', 'Uber', 'DoorDash', 'Eventbrite', 'Hacker News', 'Bluesky']

type Answer = {
  q: string
  a: ReactNode
  proof?: ReactNode
  shape?: ComponentProps<typeof Section>['shape']
  band?: true
}

const faq = (analyticsOn: boolean): Answer[] => [
  {
    q: 'What is OpenWrapped?',
    shape: 'aside',
    proof: (
      <figure className="proof">
        <Clip name="Netflix" />
        <figcaption>
          A sample Netflix wrap, on a loop. <PauseLoops />
        </figcaption>
      </figure>
    ),
    a: (
      <p>
        It's a web page that turns your {and} data exports into a video about your {year}. It can
        also use your public GitHub, GitLab, Hacker News or Bluesky activity. You can save the video
        and post it, and download its cards as PNG images. Type your handle at the top of the home
        page, or drop your export under "Have a data export?" further down. The page then scrolls to
        your video.
      </p>
    ),
  },
  {
    q: 'Which services work?',
    shape: 'aside',
    proof: (
      <figure className="proof ends">
        {guided.map((name) => (
          <EndFrame key={name} name={name} />
        ))}
        <figcaption>
          The last cards of sample Netflix, Uber, DoorDash, Eventbrite, Hacker News and Bluesky
          wraps.
        </figcaption>
      </figure>
    ),
    a: (
      <p>
        These, for now: <GuideLinks sources={[...vendors, ...handleSources]} />.
      </p>
    ),
  },
  {
    q: 'How do I get my data?',
    a: (
      <p>
        Ask the service for a copy of your data. It lets you download the file when it's ready. The
        guides for <GuideLinks sources={vendors} /> show where to ask and which file to drop.{' '}
        <GuideLinks sources={handleSources} /> don't need an export. Type your handle instead.
      </p>
    ),
  },
  {
    q: 'How does the GitHub wrap work?',
    shape: 'aside',
    proof: <Card name="GitHub" title="Commits" />,
    a: (
      <>
        <p>
          Type your handle under "Or try it with your handle". Your browser asks GitHub's public API
          about your {year}: commits, pull requests and issues. There's no sign-in and no token, so
          only public activity counts.
        </p>
        <p>
          Commits come from GitHub's commit search. It looks only at the default branch of each
          public repository. It also counts a commit again in every fork or mirror that has a copy.
          So your count can be lower or higher than the contribution graph on your profile, and
          sometimes far higher. If you made more than 200 commits in the year, the top repos and the
          cards about when you committed use your latest 200.
        </p>
        <p>
          GitHub also credits you with any commit made under your email address, even one a stranger
          made after copying your address from a tutorial. So a commit counts only if it's in a repo
          you own, or in one you opened a pull request to in {year}. A commit you pushed straight to
          someone else's repo, with no pull request, doesn't count.
        </p>
        <p>
          GitHub allows 10 searches a minute for visitors who aren't signed in. A lookup uses 4 or 5
          of them, so you get two lookups a minute. If you hit the limit, the page counts down to
          when GitHub allows more and tries again by itself, up to twice. Look up the same handle
          again in this tab and its wrap shows without asking GitHub.
        </p>
      </>
    ),
  },
  {
    q: 'How does the GitLab wrap work?',
    shape: 'aside mirror',
    proof: <Card name="GitLab" title="Commits pushed" />,
    a: (
      <>
        <p>
          Pick GitLab under "Or try it with your handle" and type your username. Your browser asks
          GitLab's public API about your {year}: pushes, merge requests and issues you opened, and
          the names of the projects you worked on. Only gitlab.com accounts work, not self-managed
          GitLab. There's no sign-in and no token, so only public activity counts, and a private
          profile shows none.
        </p>
        <p>
          OpenWrapped counts commits from your pushes. So the count includes every commit in each
          push, even ones other people wrote that you merged or rebased in. If you pushed 500 or
          more times in the year, the cards use your latest 500 pushes.
        </p>
        <p>
          GitLab limits how many requests visitors who aren't signed in can make from one IP address
          each hour. A lookup takes 5 requests for most people and up to 14 for a very busy year. If
          you hit the limit, try again later.
        </p>
      </>
    ),
  },
  {
    q: 'How does the Hacker News wrap work?',
    shape: 'aside',
    proof: <Card name="Hacker News" title="Stories" />,
    a: (
      <>
        <p>
          Pick Hacker News under "Or try it with your handle" and type your username, with the same
          capitals as on your profile. Your browser asks Hacker News Search, which Algolia runs for
          Hacker News, for your stories and comments in {year}. There's no sign-in. It reads each
          story's title, points and time, and only the time of each comment, never the text. The{' '}
          <a href={`${base}how-to/hacker-news/`}>Hacker News guide</a> has the details.
        </p>
        <p>
          The counts come from HN Search, which leaves out dead and deleted posts. So they can
          differ a little from your profile. If you posted more than 5,000 stories or comments in
          the year, the points, the top story and the cards about when you posted use your latest
          5,000 of each.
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
    shape: 'aside mirror',
    proof: <Card name="Bluesky" title="Posts" />,
    a: (
      <>
        <p>
          Pick Bluesky under "Or try it with your handle" and type your full handle, such as
          name.bsky.social or your own domain. Your browser asks Bluesky's public AppView for your
          feed. Bluesky Social PBC runs it at public.api.bsky.app. There's no sign-in. It reads the
          text, time, hashtags, likes and reposts of your public posts and replies from {year}. It
          leaves out your reposts of other people's posts. The{' '}
          <a href={`${base}how-to/bluesky/`}>Bluesky guide</a> has the details.
        </p>
        <p>
          Likes and reposts are counted as of today. Bluesky can't be asked for one year, so the
          lookup reads your feed back from today, 100 items a request. It stops after 20 requests,
          and then the counts say "at least".
        </p>
        <p>
          Bluesky has a setting that asks apps not to show your account to people who aren't signed
          in. If you turned it on, there's no wrap.
        </p>
      </>
    ),
  },
  {
    q: 'Are my files uploaded anywhere?',
    shape: 'aside',
    proof: (
      <figure className="proof leaves-proof">
        <WhatLeaves counting={analyticsOn} />
        <ConnectSrc />
      </figure>
    ),
    a: (
      <>
        <p>
          No. Your browser reads the files in this tab and builds the video and its cards there.
          Nothing from your files is sent to a server, and nothing is kept after you close the tab.
          A lookup sends the handle you type to the one service you picked: GitHub, GitLab, Bluesky
          or Hacker News Search, which Algolia runs. That service sees your IP address and that the
          request came from OpenWrapped, as with any site that uses its API.
        </p>
        <p>
          The page's security policy also tells your browser to block connections to all other
          servers. The only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs
          {analyticsOn ? " and Umami's page counter" : ''}. None of them ever gets your files or
          anything read from them.
        </p>
      </>
    ),
  },
  {
    q: 'Which browsers can make the video?',
    a: (
      <p>
        The preview and the cards work in any current browser. Saving the MP4 needs a browser that
        can make video files itself. A recent Chrome, Edge or Safari can. A soundtrack also needs a
        browser that can make AAC or Opus audio. If your browser can't do one of these, the page
        tells you when you try to save.
      </p>
    ),
  },
  {
    q: `Why only ${year}?`,
    band: true,
    a: (
      <p>
        OpenWrapped makes one wrap, for {year}. Your export holds your whole history, and the wrap
        counts only what happened in {year}.
      </p>
    ),
  },
  {
    q: 'What does the analytics collect?',
    band: true,
    a: analyticsOn ? (
      <p>
        It counts page views with Umami Cloud. For each view it records the page you opened, its
        title and the page you came from. It also records your browser, operating system, device
        type, screen size, language and rough location (country, region and city). A how-to guide
        counts like any page, so opening one records its path, such as <code>/how-to/uber/</code>{' '}
        for the Uber guide. It counts page views from one browser as one visitor for about a month,
        using a hash of your IP address and browser. It sets no cookies and doesn't store your IP
        address. It also counts four actions: opening a sample, making a wrap from a handle, making
        one from a file, and saving one. Each count carries the action's name, such as "save", and
        the same details as a page view. It carries nothing about your service, handle or file. It
        never gets your files, what's in them or their names. The{' '}
        <a href={`${base}privacy/`}>privacy page</a> has the details and a box to opt out.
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
    band: true,
    a: (
      <p>
        It's free and open source under the MIT license. It's an independent project, not affiliated
        with {notAffiliatedWith}. Wrapped® is a registered trademark of Spotify AB.
      </p>
    ),
  },
]

const section = ({ q, a, proof, shape }: Answer) => (
  <Section key={q} heading={q} proof={proof} shape={shape}>
    {a}
  </Section>
)

export function FaqPage() {
  const answers = faq(analyticsOn())
  return (
    <main className="doc">
      <div className="doc-hero">
        <DocTitle lines={['Questions,', 'answered.']} />
        <p className="lede">What people ask before they drop a file in.</p>
        <div className="doc-hero-actions">
          <WrapButton />
        </div>
      </div>
      {answers.filter((answer) => !answer.band).map(section)}
      <div className="band">{answers.filter((answer) => answer.band).map(section)}</div>
    </main>
  )
}
