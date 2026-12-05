import type { Slide, Vendor } from '@/types/domain'

export type GithubHandle = string & { readonly brand: 'GithubHandle' }
export type GitlabHandle = string & { readonly brand: 'GitlabHandle' }
export type HackerNewsHandle = string & { readonly brand: 'HackerNewsHandle' }
export type BlueskyHandle = string & { readonly brand: 'BlueskyHandle' }

const githubPattern = /^[a-z\d](?:-?[a-z\d]){0,38}$/i
// Gitlab::PathRegex::NAMESPACE_FORMAT_REGEX: no leading '-', no trailing '.', and no '.git' or '.atom' suffix.
const gitlabPattern = /^(?:[a-z\d_.][a-z\d_.-]*[a-z\d_-]|[a-z\d_])$/i
const gitlabSuffix = /\.(?:git|atom)$/
const hackerNewsPattern = /^[a-z\d_-]{2,15}$/i
// atproto handle syntax: dot-separated segments of 1 to 63 letters, digits and inner hyphens; the last starts with a letter.
const blueskyPattern = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z](?:[a-z\d-]{0,61}[a-z\d])?$/

// A pasted profile link counts as its handle. A link to another site, or a deeper path, is left to fail the pattern.
const githubLink = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)\/?(?:[?#].*)?$/i
const gitlabLink = /^(?:https?:\/\/)?(?:www\.)?gitlab\.com\/([^/?#]+)\/?(?:[?#].*)?$/i
const hackerNewsLink = /^(?:https?:\/\/)?(?:www\.)?news\.ycombinator\.com\/user\?id=([^&#]+)$/i
const blueskyLink = /^(?:https?:\/\/)?(?:www\.)?bsky\.app\/profile\/([^/?#]+)\/?$/i

const typed = (raw: string, link: RegExp) => {
  const text = raw.trim()
  return (link.exec(text)?.[1] ?? text).replace(/^@/, '').replace(/\/$/, '')
}

export function parseGithubHandle(raw: string): GithubHandle | undefined {
  const handle = typed(raw, githubLink)
  return handle.length <= 39 && githubPattern.test(handle) ? (handle as GithubHandle) : undefined
}

export function parseGitlabHandle(raw: string): GitlabHandle | undefined {
  const handle = typed(raw, gitlabLink)
  return handle.length <= 255 && gitlabPattern.test(handle) && !gitlabSuffix.test(handle)
    ? (handle as GitlabHandle)
    : undefined
}

export function parseHackerNewsHandle(raw: string): HackerNewsHandle | undefined {
  const handle = typed(raw, hackerNewsLink)
  return hackerNewsPattern.test(handle) ? (handle as HackerNewsHandle) : undefined
}

export function parseBlueskyHandle(raw: string): BlueskyHandle | undefined {
  const handle = typed(raw, blueskyLink).toLowerCase()
  return handle.length <= 253 && blueskyPattern.test(handle) ? (handle as BlueskyHandle) : undefined
}

/** A lookup that hit the source's rate limit, and how many seconds until it can run again. */
export class RetryLater extends Error {
  readonly seconds: number
  constructor(message: string, seconds: number) {
    super(message)
    this.seconds = seconds
  }
}

/** The seconds a RetryLater asks to wait. Read by shape, since a lazy chunk can carry its own copy of the class. */
export const retrySeconds = (e: unknown) =>
  e instanceof Error && 'seconds' in e && typeof e.seconds === 'number' ? e.seconds : undefined

type Get = (url: string, init: RequestInit) => Promise<Response>
/** A handle that passed its source's rules, and how to look it up. */
export type Lookup = { handle: string; run: (year: number, get: Get) => Promise<Slide[]> }

const loaded = <T>(module: Promise<T>) =>
  module.catch(() => {
    throw new Error("The lookup couldn't load. Reload the page to try again.")
  })

export type HandleSource = {
  /** The name of the handle in a shared link's query, as in ?github=octocat. */
  key: 'github' | 'gitlab' | 'hackernews' | 'bluesky'
  name: string
  label: string
  placeholder: string
  malformed: string
  guide?: Vendor['guide']
  parse: (raw: string) => Lookup | undefined
}

export const handleSources: [HandleSource, ...HandleSource[]] = [
  {
    key: 'github',
    name: 'GitHub',
    label: 'GitHub handle',
    placeholder: 'octocat',
    malformed:
      "A GitHub handle has up to 39 letters, digits and hyphens. It can't start or end with a hyphen, or have two hyphens in a row.",
    parse: (raw) => {
      const handle = parseGithubHandle(raw)
      return handle === undefined
        ? undefined
        : {
            handle,
            run: async (year, get) =>
              (await loaded(import('./github'))).lookUpGithub(handle, year, get),
          }
    },
  },
  {
    key: 'gitlab',
    name: 'GitLab',
    label: 'GitLab username',
    placeholder: 'tanuki',
    malformed:
      "A GitLab username has up to 255 letters, digits, underscores, hyphens and dots. It can't start with a hyphen, or end with a dot, .git or .atom.",
    parse: (raw) => {
      const handle = parseGitlabHandle(raw)
      return handle === undefined
        ? undefined
        : {
            handle,
            run: async (year, get) =>
              (await loaded(import('./gitlab'))).fetchGitlab(handle, year, get),
          }
    },
  },
  {
    key: 'hackernews',
    name: 'Hacker News',
    label: 'Hacker News username',
    placeholder: 'dang',
    malformed: 'A Hacker News username is 2 to 15 letters, digits, hyphens and underscores.',
    guide: 'how-to/hacker-news/',
    parse: (raw) => {
      const handle = parseHackerNewsHandle(raw)
      return handle === undefined
        ? undefined
        : {
            handle,
            run: async (year, get) =>
              (await loaded(import('./hackernews'))).fetchHackerNews(handle, year, get),
          }
    },
  },
  {
    key: 'bluesky',
    name: 'Bluesky',
    label: 'Bluesky handle',
    placeholder: 'name.bsky.social',
    malformed:
      'A Bluesky handle is a full domain name, like name.bsky.social or a custom domain such as nick.dev.',
    guide: 'how-to/bluesky/',
    parse: (raw) => {
      const handle = parseBlueskyHandle(raw)
      return handle === undefined
        ? undefined
        : {
            handle,
            run: async (year, get) =>
              (await loaded(import('./bluesky'))).fetchBluesky(handle, year, get),
          }
    },
  },
]
