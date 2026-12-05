import { funFacts, lateNight, ranking } from '@/lib/ingest/stats'
import type { Slide, StatSlide } from '@/types/domain'

import { type GithubHandle, parseGithubHandle, RetryLater } from './handles'

export type Activity = {
  login: string
  commits: number
  sample: { wallClock: Date; repo: string }[]
  pulledTo: string[]
  pulls: number
  issues: number
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function githubSlides({
  login,
  commits,
  sample,
  pulledTo,
  pulls,
  issues,
}: Activity): Slide[] {
  // GitHub credits a commit to the account that owns its author email, so strangers who commit with an email copied from a tutorial show up in that account's search.
  // shortcut: commits pushed straight to an org repo with no pull request from the user this year are dropped too, match on more than owner and PRs if users miss them.
  const prRepos = new Set(pulledTo.map((r) => r.toLowerCase()))
  const isMine = (repo: string) =>
    repo.toLowerCase().startsWith(`${login.toLowerCase()}/`) || prRepos.has(repo.toLowerCase())
  const mine = sample.filter((c) => isMine(c.repo))
  const dates = mine.map((c) => c.wallClock)
  // shortcut: each search page is a request against a limit of 10 a minute, so repos and timing come from the latest 200 commits, add pages or a token if heavy users want exact figures.
  const partial = sample.length < commits
  const dropped = mine.length < sample.length
  const total = dropped ? mine.length : commits
  const note = partial ? `, in your latest ${mine.length} commits` : ''
  const repos = mine.map((c) => c.repo)
  const committed: Slide[] = total
    ? [
        {
          kind: 'stat',
          title: 'Commits',
          value: total,
          detail: `${dropped && partial ? 'or more, ' : ''}across ${partial ? 'at least ' : ''}${counted(new Set(repos).size, 'repo')}`,
          lead: 'How much did you ship?',
        },
      ]
    : []
  const opened: Slide[] =
    pulls || issues
      ? [
          {
            kind: 'stat',
            title: 'Pull requests',
            value: pulls,
            detail: `and ${counted(issues, 'issue')} opened`,
            lead: 'How many pull requests did you open?',
          },
        ]
      : []
  const sampled: Slide[] = mine.length
    ? [
        {
          ...ranking(
            'Top repos',
            repos,
            partial ? `of your latest ${mine.length} commits` : 'commits',
          ),
          lead: 'Where did you commit the most?',
        },
        {
          kind: 'stat',
          title: 'Late-night commits',
          value: lateNight(dates),
          detail: `Made between midnight and 4am${note}`,
          lead: 'Any commits after midnight?',
          funFact: true,
        },
        ...funFacts(dates, 'commits').map(
          (f): StatSlide => ({ ...f, detail: `${f.detail}${note}` }),
        ),
      ]
    : []
  return [...committed, ...opened, ...sampled]
}

const api = 'https://api.github.com'
const perPage = 100
const maxPages = 2

const unreadable = () => new Error("GitHub sent an answer this page can't read. Try again later.")
// GitHub sends retry-after for its secondary limit, and the reset time for the hourly one.
function secondsToWait(headers: Headers) {
  const read = (name: string) => Number(headers.get(name) || NaN)
  const after = read('retry-after')
  if (Number.isFinite(after)) return after
  // A reset already past means this clock runs ahead of GitHub's, so it would retry every second until then.
  const reset = read('x-ratelimit-reset') - Date.now() / 1000
  return reset > 0 ? reset : 60
}
class RateLimited extends RetryLater {
  constructor(headers: Headers) {
    const seconds = Math.ceil(secondsToWait(headers))
    super("GitHub's lookup limit is used up.", Math.min(120, Math.max(1, seconds)))
  }
}
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function totalCount(body: unknown) {
  const total = isRecord(body) ? body.total_count : undefined
  if (typeof total === 'number' && Number.isSafeInteger(total) && total >= 0) return total
  throw unreadable()
}

function commitOf(item: unknown): Activity['sample'][number] {
  const author = isRecord(item) && isRecord(item.commit) ? item.commit.author : undefined
  const date = isRecord(author) && typeof author.date === 'string' ? author.date : ''
  const clock = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.exec(date)?.[0]
  const repo = isRecord(item) && isRecord(item.repository) ? item.repository.full_name : undefined
  const wallClock = new Date(clock ?? NaN)
  if (Number.isNaN(wallClock.getTime()) || typeof repo !== 'string') throw unreadable()
  return { wallClock, repo }
}

function repoOf(item: unknown) {
  const url = isRecord(item) ? item.repository_url : undefined
  const repo = typeof url === 'string' ? /\/repos\/([^/]+\/[^/]+)$/.exec(url)?.[1] : undefined
  if (!repo) throw unreadable()
  return repo
}

function commitPage(body: unknown) {
  const items = isRecord(body) && Array.isArray(body.items) ? body.items : undefined
  if (!items) throw unreadable()
  return { total: totalCount(body), commits: items.map(commitOf) }
}

type Get = (url: string, init: RequestInit) => Promise<Response>

export async function fetchGithub(handle: GithubHandle, year: number, get: Get): Promise<Slide[]> {
  const noSuchUser = new Error(`No GitHub user named ${handle}. Check the spelling.`)
  const json = async (path: string, missing?: Error): Promise<unknown> => {
    let res: Response
    try {
      res = await get(`${api}${path}`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      })
    } catch {
      throw new Error("Couldn't reach GitHub. Check your connection and try again.")
    }
    if (missing && (res.status === 404 || res.status === 422)) throw missing
    if (res.status === 403 || res.status === 429) throw new RateLimited(res.headers)
    if (!res.ok) throw new Error(`GitHub answered with error ${res.status}. Try again later.`)
    try {
      return await res.json()
    } catch {
      throw unreadable()
    }
  }

  async function loginFromReadOnlySearchNotUsersPath() {
    const users = await json(
      `/search/users?q=user:${encodeURIComponent(handle)}&per_page=1`,
      noSuchUser, // GitHub answers 422 when user: names no account
    )
    if (!isRecord(users) || !Array.isArray(users.items)) throw unreadable()
    const user: unknown = users.items[0]
    if (user === undefined) throw noSuchUser
    if (!isRecord(user)) throw unreadable()
    const login = parseGithubHandle(typeof user.login === 'string' ? user.login : '')
    if (!login || login.toLowerCase() !== handle.toLowerCase()) throw unreadable()
    if (user.type === 'Organization')
      throw new Error(`${login} is an organization. Type a person's GitHub handle.`)
    return login
  }

  const login = await loginFromReadOnlySearchNotUsersPath()
  const author = `author:${encodeURIComponent(login)}`
  const range = `${year}-01-01..${year}-12-31`

  const searchCommits = async (page: number) =>
    commitPage(
      await json(
        `/search/commits?q=${author}+author-date:${range}&sort=author-date&per_page=${perPage}&page=${page}`,
      ),
    )

  async function commits() {
    const first = await searchCommits(1)
    const pages =
      first.commits.length < perPage ? 1 : Math.min(maxPages, Math.ceil(first.total / perPage))
    const later = await Promise.allSettled(
      Array.from({ length: pages - 1 }, (_, i) => searchCommits(i + 2)),
    )
    const sample = [...first.commits]
    for (const page of later) {
      if (page.status === 'rejected' && page.reason instanceof RateLimited) break
      if (page.status === 'rejected') throw page.reason
      sample.push(...page.value.commits)
    }
    return { total: first.total, sample }
  }
  const searchIssues = (type: 'pr' | 'issue', perPage: number) =>
    json(`/search/issues?q=${author}+type:${type}+created:${range}&per_page=${perPage}`)

  // shortcut: the repos come from the year's latest 100 pull requests, read more pages if prolific users miss repos.
  async function pullRequests() {
    const body = await searchIssues('pr', 100)
    const items = isRecord(body) && Array.isArray(body.items) ? body.items : undefined
    if (!items) throw unreadable()
    return { pulls: totalCount(body), pulledTo: items.map(repoOf) }
  }

  const [{ total, sample }, { pulls, pulledTo }, issues] = await Promise.all([
    commits(),
    pullRequests(),
    searchIssues('issue', 1).then(totalCount),
  ])
  return githubSlides({ login, commits: total, sample, pulledTo, pulls, issues })
}

const looked = new Map<string, Slide[]>()

/** Starts a fresh tab's cache, for tests. */
export const forgetGithubLookups = () => looked.clear()

export async function lookUpGithub(handle: GithubHandle, year: number, get: Get) {
  const key = `${handle.toLowerCase()} ${year}`
  const slides = looked.get(key) ?? (await fetchGithub(handle, year, get))
  looked.set(key, slides)
  return slides
}
