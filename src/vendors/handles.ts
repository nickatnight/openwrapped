import type { Slide, Vendor } from '../domain'

export type GithubHandle = string & { readonly brand: 'GithubHandle' }
export type GitlabHandle = string & { readonly brand: 'GitlabHandle' }
export type HackerNewsHandle = string & { readonly brand: 'HackerNewsHandle' }

const githubPattern = /^[a-z\d](?:-?[a-z\d]){0,38}$/i
// Gitlab::PathRegex::NAMESPACE_FORMAT_REGEX: no leading '-', no trailing '.', and no '.git' or '.atom' suffix.
const gitlabPattern = /^(?:[a-z\d_.][a-z\d_.-]*[a-z\d_-]|[a-z\d_])$/i
const gitlabSuffix = /\.(?:git|atom)$/
const hackerNewsPattern = /^[a-z\d_-]{2,15}$/i

const typed = (raw: string) => raw.trim().replace(/^@/, '')

export function parseGithubHandle(raw: string): GithubHandle | undefined {
  const handle = typed(raw)
  return handle.length <= 39 && githubPattern.test(handle) ? (handle as GithubHandle) : undefined
}

export function parseGitlabHandle(raw: string): GitlabHandle | undefined {
  const handle = typed(raw)
  return handle.length <= 255 && gitlabPattern.test(handle) && !gitlabSuffix.test(handle)
    ? (handle as GitlabHandle)
    : undefined
}

// Case is kept: HN usernames, and HN Search's author_ tag, are case-sensitive.
export function parseHackerNewsHandle(raw: string): HackerNewsHandle | undefined {
  const handle = typed(raw)
  return hackerNewsPattern.test(handle) ? (handle as HackerNewsHandle) : undefined
}

type Get = (url: string, init: RequestInit) => Promise<Response>
export type Lookup = (year: number, get: Get) => Promise<Slide[]>

const loaded = <T>(module: Promise<T>) =>
  module.catch(() => {
    throw new Error("The lookup couldn't load. Reload the page to try again.")
  })

export type HandleSource = {
  name: string
  label: string
  placeholder: string
  malformed: string
  guide?: Vendor['guide']
  parse: (raw: string) => Lookup | undefined
}

export const handleSources: [HandleSource, ...HandleSource[]] = [
  {
    name: 'GitHub',
    label: 'GitHub handle',
    placeholder: 'octocat',
    malformed:
      "A GitHub handle is up to 39 letters, digits and single hyphens, and doesn't start or end with a hyphen.",
    parse: (raw) => {
      const handle = parseGithubHandle(raw)
      return handle === undefined
        ? undefined
        : async (year, get) => (await loaded(import('./github'))).fetchGithub(handle, year, get)
    },
  },
  {
    name: 'GitLab',
    label: 'GitLab username',
    placeholder: 'tanuki',
    malformed:
      "A GitLab username is up to 255 letters, digits, underscores, hyphens and dots. It doesn't start with a hyphen or end with a dot, .git or .atom.",
    parse: (raw) => {
      const handle = parseGitlabHandle(raw)
      return handle === undefined
        ? undefined
        : async (year, get) => (await loaded(import('./gitlab'))).fetchGitlab(handle, year, get)
    },
  },
  {
    name: 'Hacker News',
    label: 'Hacker News username',
    placeholder: 'pg',
    malformed: 'A Hacker News username is 2 to 15 letters, digits, hyphens and underscores.',
    guide: 'how-to/hacker-news/',
    parse: (raw) => {
      const handle = parseHackerNewsHandle(raw)
      return handle === undefined
        ? undefined
        : async (year, get) =>
            (await loaded(import('./hackernews'))).fetchHackerNews(handle, year, get)
    },
  },
]
