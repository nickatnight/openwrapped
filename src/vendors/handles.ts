import type { Slide } from '../domain'

export type GithubHandle = string & { readonly brand: 'GithubHandle' }
export type GitlabHandle = string & { readonly brand: 'GitlabHandle' }

const githubPattern = /^[a-z\d](?:-?[a-z\d]){0,38}$/i
// Gitlab::PathRegex::NAMESPACE_FORMAT_REGEX: no leading '-', no trailing '.', and no '.git' or '.atom' suffix.
const gitlabPattern = /^(?:[a-z\d_.][a-z\d_.-]*[a-z\d_-]|[a-z\d_])$/i
const gitlabSuffix = /\.(?:git|atom)$/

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

type Get = (url: string, init: RequestInit) => Promise<Response>
/** A lookup bound to a handle its source has already parsed, so each source keeps its own handle type. */
export type Lookup = (year: number, get: Get) => Promise<Slide[]>

// The fetchers load on the first lookup, keeping them out of the home page's JS budget.
const loaded = <T>(module: Promise<T>) =>
  module.catch(() => {
    throw new Error("The lookup couldn't load. Reload the page to try again.")
  })

export type HandleSource = {
  name: string
  /** The field's name, also used in "Type your …". */
  label: string
  placeholder: string
  malformed: string
  /** A lookup for `raw`, or undefined when it isn't a valid handle on this source. */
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
]
