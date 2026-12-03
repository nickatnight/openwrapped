import { cspFor } from '../csp'
import { breakAfter } from './HowTo'

/** Which action a connect-src source serves, so the What leaves this tab picker can light it. */
const serviceOf: Record<string, string> = {
  'api.github.com': 'github',
  'gitlab.com': 'gitlab',
  'hn.algolia.com': 'hackernews',
}

/** The page's own connect-src, one source per row, rendered from the policy the build ships. */
export function ConnectSrc() {
  const [, connect] = cspFor(import.meta.env.VITE_UMAMI_WEBSITE_ID)
  const sources = connect.split(' ').slice(1)
  return (
    <figure data-ui className="proof connect">
      <figcaption>
        This page's <code>connect-src</code> names the only servers it may talk to
      </figcaption>
      <ul>
        {sources.map((source) => (
          <li key={source} className={serviceOf[new URL(source).hostname] ?? 'umami'}>
            {breakAfter(source, '/')}
          </li>
        ))}
      </ul>
    </figure>
  )
}

/** Pick what you do on the site; the rows of the page's own policy that it uses light up (CSS only). */
export function WhatLeaves({ counting }: { counting: boolean }) {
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
