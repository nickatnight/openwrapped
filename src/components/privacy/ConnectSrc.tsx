import { breakAfter } from '@/components/ui/breakAfter'
import { cspFor } from '@/lib/csp'

const serviceOf: Record<string, string> = {
  'api.github.com': 'github',
  'gitlab.com': 'gitlab',
  'hn.algolia.com': 'hackernews',
  'public.api.bsky.app': 'bluesky',
}

export function ConnectSrc() {
  const connect = cspFor(import.meta.env.VITE_UMAMI_WEBSITE_ID).find((d) =>
    d.startsWith('connect-src '),
  )
  const sources = connect?.split(' ').slice(1) ?? []
  return (
    <figure data-ui className="proof connect">
      <figcaption>
        This page's security policy lists the only outside servers it may connect to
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
