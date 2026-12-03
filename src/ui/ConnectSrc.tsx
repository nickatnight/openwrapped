import { cspFor } from '../csp'
import { breakAfter } from './breakAfter'

const serviceOf: Record<string, string> = {
  'api.github.com': 'github',
  'gitlab.com': 'gitlab',
  'hn.algolia.com': 'hackernews',
}

export function ConnectSrc() {
  const connect = cspFor(import.meta.env.VITE_UMAMI_WEBSITE_ID).find((d) =>
    d.startsWith('connect-src '),
  )
  const sources = connect?.split(' ').slice(1) ?? []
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
