import { UMAMI_HOST, validId } from './analytics'

const githubGetOnlyPaths = [
  'https://api.github.com/search/users',
  'https://api.github.com/search/commits',
  'https://api.github.com/search/issues',
].join(' ')

// The one prefix (trailing /): GitLab puts the user id mid-path.
const gitlabUserPaths = 'https://gitlab.com/api/v4/users https://gitlab.com/api/v4/users/'

// Hacker News Search (run by Algolia): the one read-only path a Hacker News lookup uses.
const hackerNewsSearchPath = 'https://hn.algolia.com/api/v1/search_by_date'

// blob: workers are mediabunny's own encoder helpers; they inherit this CSP, so connect-src binds them too.
export function cspFor(umamiWebsiteId: string | undefined) {
  return [
    "default-src 'self'",
    `connect-src ${githubGetOnlyPaths} ${gitlabUserPaths} ${hackerNewsSearchPath}${validId(umamiWebsiteId) ? ` ${UMAMI_HOST}/api/send` : ''}`,
    "img-src 'self' data:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ] as const
}
