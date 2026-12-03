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
