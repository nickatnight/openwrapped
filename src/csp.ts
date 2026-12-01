import { UMAMI_HOST, validId } from './analytics'

const githubGetOnlyPaths = [
  'https://api.github.com/search/users',
  'https://api.github.com/search/commits',
  'https://api.github.com/search/issues',
].join(' ')

// blob: workers are mediabunny's own encoder helpers; they inherit this CSP, so connect-src binds them too.
export function cspFor(umamiWebsiteId: string | undefined) {
  return [
    "default-src 'self'",
    `connect-src ${githubGetOnlyPaths}${validId(umamiWebsiteId) ? ` ${UMAMI_HOST}/api/send` : ''}`,
    "img-src 'self' data:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}
