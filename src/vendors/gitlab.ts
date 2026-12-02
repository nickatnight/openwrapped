import type { Slide, StatSlide } from '../domain'
import { busiestMonth, funFacts, lateNight, monthBlocks, ranking } from '../ingest/stats'

export type GitlabHandle = string & { readonly brand: 'GitlabHandle' }

// Gitlab::PathRegex::NAMESPACE_FORMAT_REGEX: no leading '-', no trailing '.', and no '.git' or '.atom' suffix.
const handlePattern = /^(?:[a-z\d_.][a-z\d_.-]*[a-z\d_-]|[a-z\d_])$/i
const suffix = /\.(?:git|atom)$/

export function parseHandle(raw: string): GitlabHandle | undefined {
  const handle = raw.trim().replace(/^@/, '')
  return handle.length <= 255 && handlePattern.test(handle) && !suffix.test(handle)
    ? (handle as GitlabHandle)
    : undefined
}

export type Activity = {
  pushes: { at: Date; project: number; commits: number }[]
  projectNames: ReadonlyMap<number, string>
  mergeRequests: number
  issues: number
  /** Which event streams stopped at the page cap, so their figures are a floor. */
  capped: { pushes: boolean; mergeRequests: boolean; issues: boolean }
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function gitlabSlides({
  pushes,
  projectNames,
  mergeRequests,
  issues,
  capped,
}: Activity): Slide[] {
  // Branch deletions and bulk pushes over GitLab's event limit carry commit_count 0, so they add no time either.
  const withCommits = pushes.filter((p) => p.commits > 0)
  const dates = withCommits.map((p) => p.at)
  const commits = withCommits.reduce((sum, p) => sum + p.commits, 0)
  const latest = `in your latest ${pushes.length} pushes`
  const note = capped.pushes ? `, ${latest}` : ''
  // shortcut: a project missing from the first 200 contributed projects is left out of the ranking; read more pages if users report gaps.
  const named = withCommits.flatMap((p) => {
    const name = projectNames.get(p.project)
    return name ? Array<string>(p.commits).fill(name) : []
  })
  const pushed: Slide[] = commits
    ? [
        {
          kind: 'stat',
          title: 'Commits pushed',
          value: commits,
          detail: `across ${counted(new Set(withCommits.map((p) => p.project)).size, 'project')}${note}`,
          lead: 'How much did you ship?',
        },
      ]
    : []
  const opened: Slide[] =
    mergeRequests || issues
      ? [
          {
            kind: 'stat',
            title: 'Merge requests',
            value: mergeRequests,
            detail: `${capped.mergeRequests ? 'or more, ' : ''}and ${capped.issues ? 'at least ' : ''}${counted(issues, 'issue')} opened`,
            lead: 'How many merge requests did you open?',
          },
        ]
      : []
  const ranked: Slide[] = named.length
    ? [
        {
          ...ranking('Top projects', named, capped.pushes ? `commits ${latest}` : 'commits'),
          lead: 'Where did you push the most?',
        },
      ]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(capped.pushes && { detail: `In your latest ${pushes.length} pushes` }),
          lead: 'When did you push the most?',
          blocks: monthBlocks(dates),
          funFact: true,
        },
        {
          kind: 'stat',
          title: 'Late-night pushes',
          value: lateNight(dates),
          detail: `Made between midnight and 4am${note}`,
          lead: 'Any pushes after midnight?',
          funFact: true,
        },
        ...funFacts(dates, 'pushes').map(
          (f): StatSlide => ({ ...f, detail: `${f.detail}${note}` }),
        ),
      ]
    : []
  return [...pushed, ...opened, ...ranked, ...timed]
}

const api = 'https://gitlab.com/api/v4/users'
const perPage = 100
const maxEventPages = 10
const maxProjectPages = 2

const unreadable = () => new Error("GitLab sent an answer this page can't read.")
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const isCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

function listOf(body: unknown) {
  if (!Array.isArray(body)) throw unreadable()
  return body
}

function pushOf(event: unknown): Activity['pushes'][number] {
  const data = isRecord(event) && isRecord(event.push_data) ? event.push_data : undefined
  const created = isRecord(event) && typeof event.created_at === 'string' ? event.created_at : ''
  const at = new Date(/^\d{4}-\d\d-\d\dT/.test(created) ? created : NaN)
  const project = isRecord(event) ? event.project_id : undefined
  if (Number.isNaN(at.getTime()) || !isCount(project) || !isCount(data?.commit_count))
    throw unreadable()
  return { at, project, commits: data.commit_count }
}

function openedOf(event: unknown) {
  if (!isRecord(event)) throw unreadable()
  return event
}

function projectOf(project: unknown): [number, string] {
  if (!isRecord(project) || !isCount(project.id) || typeof project.path_with_namespace !== 'string')
    throw unreadable()
  return [project.id, project.path_with_namespace]
}

type Get = (url: string, init: RequestInit) => Promise<Response>

export async function fetchGitlab(handle: GitlabHandle, year: number, get: Get): Promise<Slide[]> {
  const json = async (path: string): Promise<unknown> => {
    let res: Response
    try {
      res = await get(`${api}${path}`, {
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      })
    } catch {
      throw new Error("Couldn't reach GitLab.")
    }
    if (res.status === 401) throw new Error('GitLab now needs a sign-in for this lookup.')
    if (res.status === 429)
      throw new Error("GitLab's limit for signed-out lookups was hit. Try again in a minute.")
    if (!res.ok) throw new Error(`GitLab answered ${res.status}.`)
    try {
      return await res.json()
    } catch {
      throw unreadable()
    }
  }

  // GitLab gives no total for a busy account, so pages are read in turn until a short one or the cap.
  async function paged<T>(path: string, read: (item: unknown) => T, cap: number) {
    const items: T[] = []
    for (let page = 1; page <= cap; page++) {
      const body = listOf(await json(`${path}&per_page=${perPage}&page=${page}`))
      items.push(...body.map(read))
      if (body.length < perPage) return { items, capped: false }
    }
    return { items, capped: true }
  }

  const [user]: unknown[] = listOf(await json(`?username=${encodeURIComponent(handle)}`))
  if (user === undefined) throw new Error(`No GitLab user named ${handle}.`)
  if (
    !isRecord(user) ||
    !isCount(user.id) ||
    typeof user.username !== 'string' ||
    user.username.toLowerCase() !== handle.toLowerCase()
  )
    throw unreadable()
  const { id, username } = user

  const events = `/${id}/events?after=${year - 1}-12-31&before=${year + 1}-01-01`
  const [pushes, mergeRequests, issues, projects] = await Promise.all([
    paged(`${events}&action=pushed`, pushOf, maxEventPages),
    paged(`${events}&target_type=merge_request&action=created`, openedOf, maxEventPages),
    paged(`${events}&target_type=issue&action=created`, openedOf, maxEventPages),
    paged(`/${id}/contributed_projects?simple=true`, projectOf, maxProjectPages),
  ])
  if (!pushes.items.length && !mergeRequests.items.length && !issues.items.length)
    throw new Error(
      `No public GitLab activity for ${username} in ${year}. A private profile hides it.`,
    )
  return gitlabSlides({
    pushes: pushes.items,
    projectNames: new Map(projects.items),
    mergeRequests: mergeRequests.items.length,
    issues: issues.items.length,
    capped: {
      pushes: pushes.capped,
      mergeRequests: mergeRequests.capped,
      issues: issues.capped,
    },
  })
}
