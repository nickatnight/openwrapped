import type { Slide, StatSlide } from '../domain'
import { funFacts, lateNight, ranking } from '../ingest/stats'
import { type GithubHandle, parseGithubHandle } from './handles'

export type Activity = {
  commits: number
  sample: { wallClock: Date; repo: string }[]
  pulls: number
  issues: number
  /** True when commit search had more hits than the pages we kept (after deduping SHAs). */
  truncated?: boolean
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function githubSlides({ commits, sample, pulls, issues, truncated }: Activity): Slide[] {
  const dates = sample.map((c) => c.wallClock)
  // shortcut: each search page is a request against a limit of 10 a minute, so repos and timing come from the latest 500 commits; add pages or a token if heavy users want exact figures.
  const partial = Boolean(truncated) || sample.length < commits
  const note = partial ? `, in your latest ${sample.length} commits` : ''
  const repos = sample.map((c) => c.repo)
  const committed: Slide[] = commits
    ? [
        {
          kind: 'stat',
          title: 'Commits',
          value: commits,
          detail: `across ${partial ? 'at least ' : ''}${counted(new Set(repos).size, 'repo')}`,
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
  const sampled: Slide[] = sample.length
    ? [
        {
          ...ranking(
            'Top repos',
            repos,
            partial ? `of your latest ${sample.length} commits` : 'commits',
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
const maxPages = 5

const unreadable = () => new Error("GitHub sent an answer this page can't read.")
class RateLimited extends Error {
  constructor() {
    super("GitHub's limit for signed-out lookups was hit. Try again in a minute.")
  }
}
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function totalCount(body: unknown) {
  const total = isRecord(body) ? body.total_count : undefined
  if (typeof total === 'number' && Number.isSafeInteger(total) && total >= 0) return total
  throw unreadable()
}

type CommitHit = Activity['sample'][number] & { sha: string }

function commitOf(item: unknown): CommitHit {
  const sha = isRecord(item) && typeof item.sha === 'string' ? item.sha : ''
  const author = isRecord(item) && isRecord(item.commit) ? item.commit.author : undefined
  const date = isRecord(author) && typeof author.date === 'string' ? author.date : ''
  const clock = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.exec(date)?.[0]
  const repo = isRecord(item) && isRecord(item.repository) ? item.repository.full_name : undefined
  const wallClock = new Date(clock ?? NaN)
  if (!sha || Number.isNaN(wallClock.getTime()) || typeof repo !== 'string') throw unreadable()
  return { sha, wallClock, repo }
}

function commitPage(body: unknown) {
  const items = isRecord(body) && Array.isArray(body.items) ? body.items : undefined
  if (!items) throw unreadable()
  return { total: totalCount(body), commits: items.map(commitOf) }
}

/** One entry per commit SHA so forks and mirrors of the same commit are not counted again. */
function uniqueBySha(commits: CommitHit[]): Activity['sample'] {
  const seen = new Set<string>()
  const sample: Activity['sample'] = []
  for (const { sha, wallClock, repo } of commits) {
    if (seen.has(sha)) continue
    seen.add(sha)
    sample.push({ wallClock, repo })
  }
  return sample
}

type Get = (url: string, init: RequestInit) => Promise<Response>

export async function fetchGithub(handle: GithubHandle, year: number, get: Get): Promise<Slide[]> {
  const noSuchUser = new Error(`No GitHub user named ${handle}.`)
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
      throw new Error("Couldn't reach GitHub.")
    }
    if (missing && (res.status === 404 || res.status === 422)) throw missing
    if (res.status === 403 || res.status === 429) throw new RateLimited()
    if (!res.ok) throw new Error(`GitHub answered ${res.status}.`)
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
    const hits = [...first.commits]
    for (const page of later) {
      if (page.status === 'rejected' && page.reason instanceof RateLimited) break
      if (page.status === 'rejected') throw page.reason
      hits.push(...page.value.commits)
    }
    // total_count counts every fork/mirror hit; the slide uses unique SHAs from the pages we got.
    const sample = uniqueBySha(hits)
    return { sample, truncated: hits.length < first.total }
  }
  const opened = async (type: 'pr' | 'issue') =>
    totalCount(await json(`/search/issues?q=${author}+type:${type}+created:${range}&per_page=1`))

  const [{ sample, truncated }, pulls, issues] = await Promise.all([
    commits(),
    opened('pr'),
    opened('issue'),
  ])
  return githubSlides({ commits: sample.length, sample, pulls, issues, truncated })
}
