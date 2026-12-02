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
