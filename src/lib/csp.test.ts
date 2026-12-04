import { expect, test } from 'vitest'

import { cspFor } from './csp'

const withoutAnalytics =
  "default-src 'self'; connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed; img-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"

test('without a website ID the policy allows only the GitHub, GitLab, Hacker News Search and Bluesky endpoints a lookup reads', () => {
  expect(cspFor(undefined).join('; ')).toBe(withoutAnalytics)
  expect(cspFor('').join('; ')).toBe(withoutAnalytics)
})

test('an invalid website ID is treated as none', () => {
  expect(cspFor('evil.com').join('; ')).toBe(withoutAnalytics)
  expect(cspFor('x; connect-src *').join('; ')).toBe(withoutAnalytics)
})

test("a valid website ID adds only Umami Cloud's collection endpoint; the tracker itself is served from 'self'", () => {
  expect(cspFor('00000000-0000-4000-8000-000000000000').join('; ')).toBe(
    "default-src 'self'; connect-src https://api.github.com/search/users https://api.github.com/search/commits https://api.github.com/search/issues https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/ https://hn.algolia.com/api/v1/search_by_date https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed https://gateway.umami.is/api/send; img-src 'self' data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'",
  )
})

test("the only path prefix in connect-src is GitLab's users API, which puts the user id mid-path", () => {
  const connect = cspFor('00000000-0000-4000-8000-000000000000').find((d) =>
    d.startsWith('connect-src '),
  )
  expect(connect?.split(' ').filter((s) => s.endsWith('/'))).toEqual([
    'https://gitlab.com/api/v4/users/',
  ])
})

test('Hacker News lookups may reach only the one HN Search path they read, exact', () => {
  const connect = cspFor(undefined).find((d) => d.startsWith('connect-src ')) ?? ''
  expect(connect.split(' ').filter((s) => s.includes('algolia'))).toEqual([
    'https://hn.algolia.com/api/v1/search_by_date',
  ])
})

test('Bluesky lookups may reach only the one feed path they read, exact', () => {
  const connect = cspFor(undefined).find((d) => d.startsWith('connect-src ')) ?? ''
  expect(connect.split(' ').filter((s) => s.includes('bsky'))).toEqual([
    'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed',
  ])
})
