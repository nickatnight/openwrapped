import { busiestMonth, funFacts, lateNight, monthBlocks, rankingOf } from '@/lib/ingest/stats'
import type { Slide, StatSlide } from '@/types/domain'

import type { GitlabHandle } from './handles'

export type Activity = {
  pushes: { at: Date; project: number; commits: number }[]
  projectNames: ReadonlyMap<number, string>
  mergeRequests: number
  issues: number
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
  const latest = `your latest ${pushes.length} pushes`
  const note = capped.pushes ? `, in ${latest}` : ''
  const projects = counted(new Set(withCommits.map((p) => p.project)).size, 'project')
  const issuesOpened = `${capped.issues ? 'at least ' : ''}${counted(issues, 'issue')} opened`
  // shortcut: a project missing from the first 200 contributed projects is left out of the ranking, read more pages if users report gaps.
  const named = new Map<string, number>()
  for (const p of withCommits) {
    const name = projectNames.get(p.project)
    if (name) named.set(name, (named.get(name) ?? 0) + p.commits)
  }
  const pushed: Slide[] = commits
    ? [
        {
          kind: 'stat',
          title: 'Commits pushed',
          value: commits,
          detail: `across ${projects}${note}`,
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
            detail: `${capped.mergeRequests ? 'or more, ' : ''}and ${issuesOpened}`,
            lead: 'How many merge requests did you open?',
          },
        ]
      : []
  const ranked: Slide[] = named.size
    ? [
        {
          ...rankingOf('Top projects', named, capped.pushes ? `commits in ${latest}` : 'commits'),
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
          ...(capped.pushes && { detail: `In ${latest}` }),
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
// gitlab.com allows a signed-out IP 60 requests an hour, so a lookup takes at most 14.
const maxPushPages = 5
const maxOpenedPages = 3
const maxProjectPages = 2

const unreadable = () => new Error("GitLab sent an answer this page can't read. Try again later.")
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
  const stop = new AbortController()
  const json = async (path: string): Promise<unknown> => {
    stop.signal.throwIfAborted()
    const deadline = setTimeout(() => stop.abort(), 15_000)
    try {
      let res: Response
      try {
        res = await get(`${api}${path}`, {
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: stop.signal,
        })
      } catch {
        throw new Error("Couldn't reach GitLab. Check your connection and try again.")
      }
      if (res.status === 401) throw new Error('GitLab now needs a sign-in for this lookup.')
      if (res.status === 429)
        throw new Error(
          'GitLab limits lookups without a sign-in, and the limit is used up. Try again later.',
        )
      if (!res.ok) throw new Error(`GitLab answered with error ${res.status}. Try again later.`)
      try {
        return await res.json()
      } catch {
        if (stop.signal.aborted)
          throw new Error("Couldn't reach GitLab. Check your connection and try again.")
        throw unreadable()
      }
    } finally {
      clearTimeout(deadline)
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
  if (user === undefined) throw new Error(`No GitLab user named ${handle}. Check the spelling.`)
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
    paged(`${events}&action=pushed`, pushOf, maxPushPages),
    paged(`${events}&target_type=merge_request&action=created`, openedOf, maxOpenedPages),
    paged(`${events}&target_type=issue&action=created`, openedOf, maxOpenedPages),
    paged(`/${id}/contributed_projects?simple=true`, projectOf, maxProjectPages),
  ]).catch((error: unknown) => {
    stop.abort()
    throw error
  })
  const slides = gitlabSlides({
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
  if (!slides.length)
    throw new Error(
      `No public GitLab activity for ${username} in ${year}. A private profile hides it.`,
    )
  return slides
}
