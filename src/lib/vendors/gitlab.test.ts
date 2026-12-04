import { assert, expect, test, vi } from 'vitest'

import { cspFor } from '@/lib/csp'
import type { Slide } from '@/types/domain'

import {
  gitlabBranchDeleted,
  gitlabOpened,
  gitlabProjects,
  gitlabPush,
  gitlabUser,
} from './fixtures'
import { type Activity, fetchGitlab, gitlabSlides } from './gitlab'
import { parseGitlabHandle as parseHandle } from './handles'

test('a plain username is accepted as typed', () => {
  expect(parseHandle('stanhu')).toBe('stanhu')
  expect(parseHandle('Jane.Doe_42')).toBe('Jane.Doe_42')
  expect(parseHandle('_x-y')).toBe('_x-y')
  expect(parseHandle('.dot')).toBe('.dot')
  expect(parseHandle('a')).toBe('a')
  expect(parseHandle('a-')).toBe('a-')
})

test('one leading @ and surrounding spaces are dropped', () => {
  expect(parseHandle('  @stanhu ')).toBe('stanhu')
})

test('a 255-character username is accepted and a 256-character one is not', () => {
  expect(parseHandle('a'.repeat(255))).toBe('a'.repeat(255))
  expect(parseHandle('a'.repeat(256))).toBeUndefined()
})

test.each([
  '',
  '   ',
  '@',
  '@@stanhu',
  '-a',
  'a.',
  '.',
  'stan hu',
  'stan/hu',
  '../users',
  'name.git',
  'name.atom',
  'stan+hu',
])('%j is not a GitLab username', (raw) => {
  expect(parseHandle(raw)).toBeUndefined()
})

test('a username that only looks like a suffix elsewhere is accepted', () => {
  expect(parseHandle('git')).toBe('git')
  expect(parseHandle('name-git')).toBe('name-git')
  expect(parseHandle('name.gitx')).toBe('name.gitx')
})

const at = (local: string) => new Date(local)

const activity = (overrides: Partial<Activity> = {}): Activity => ({
  pushes: [
    { at: at('2026-03-02T01:30:00'), project: 1, commits: 3 },
    { at: at('2026-03-03T10:00:00'), project: 1, commits: 1 },
    { at: at('2026-03-04T10:00:00'), project: 1, commits: 2 },
    { at: at('2026-03-04T11:00:00'), project: 2, commits: 1 },
    { at: at('2026-03-04T12:00:00'), project: 1, commits: 1 },
  ],
  projectNames: new Map([
    [1, 'gitlab-org/gitlab'],
    [2, 'gitlab-org/gitaly'],
  ]),
  mergeRequests: 7,
  issues: 2,
  capped: { pushes: false, mergeRequests: false, issues: false },
  ...overrides,
})

const summary = (slides: Slide[]) =>
  slides.map((s) =>
    s.kind === 'stat'
      ? [s.title, s.value, s.detail]
      : [s.title, s.items.map((i) => `${i.label} ${i.count} ${s.unit}`)],
  )

test('a year of pushes gives commits, merge requests, top projects, busiest month, late-night and fun-fact slides', () => {
  expect(summary(gitlabSlides(activity()))).toEqual([
    ['Commits pushed', 8, 'across 2 projects'],
    ['Merge requests', 7, 'and 2 issues opened'],
    ['Top projects', ['gitlab-org/gitlab 7 commits', 'gitlab-org/gitaly 1 commits']],
    ['Busiest month', 'March', undefined],
    ['Late-night pushes', 1, 'Made between midnight and 4am'],
    ['Busiest day', 'Wednesday, March 4', '3 pushes'],
    ['Longest streak', '3 days', 'of pushes in a row'],
  ])
})

test('the busiest month lights its column and late-night pushes is a fun fact', () => {
  const slides = gitlabSlides(activity())
  expect(slides.find((s) => s.title === 'Busiest month')).toMatchObject({
    funFact: true,
    blocks: expect.arrayContaining([{ label: 'M', count: 5, highlight: true }]),
  })
  expect(slides.find((s) => s.title === 'Late-night pushes')).toMatchObject({ funFact: true })
})

test('a project GitLab gave no name for is left out of the ranking but still counted', () => {
  const slides = gitlabSlides(activity({ projectNames: new Map([[2, 'gitlab-org/gitaly']]) }))
  expect(summary(slides).slice(0, 3)).toEqual([
    ['Commits pushed', 8, 'across 2 projects'],
    ['Merge requests', 7, 'and 2 issues opened'],
    ['Top projects', ['gitlab-org/gitaly 1 commits']],
  ])
})

test('a push of billions of commits ranks its project without listing each commit', () => {
  const slides = gitlabSlides(
    activity({
      pushes: [
        { at: at('2026-03-02T10:00:00'), project: 1, commits: 5e9 },
        { at: at('2026-03-03T10:00:00'), project: 1, commits: 2 },
        { at: at('2026-03-04T10:00:00'), project: 2, commits: 7 },
      ],
    }),
  )
  expect(slides.find((s) => s.title === 'Top projects')).toMatchObject({
    items: [
      { label: 'gitlab-org/gitlab', count: 5e9 + 2 },
      { label: 'gitlab-org/gitaly', count: 7 },
    ],
  })
})

test('with no named project, there is no ranking slide', () => {
  const titles = gitlabSlides(activity({ projectNames: new Map() })).map((s) => s.title)
  expect(titles).not.toContain('Top projects')
  expect(titles).toContain('Commits pushed')
})

test('pushes that carried no commits count as nothing and set no times', () => {
  const slides = gitlabSlides(
    activity({
      pushes: [
        { at: at('2026-03-02T01:30:00'), project: 1, commits: 0 },
        { at: at('2026-05-02T10:00:00'), project: 2, commits: 2 },
      ],
    }),
  )
  expect(summary(slides)).toEqual([
    ['Commits pushed', 2, 'across 1 project'],
    ['Merge requests', 7, 'and 2 issues opened'],
    ['Top projects', ['gitlab-org/gitaly 2 commits']],
    ['Busiest month', 'May', undefined],
    ['Late-night pushes', 0, 'Made between midnight and 4am'],
  ])
})

test('a capped push stream says the slides cover only the latest pushes', () => {
  const slides = gitlabSlides(
    activity({ capped: { pushes: true, mergeRequests: false, issues: false } }),
  )
  expect(summary(slides)).toEqual([
    ['Commits pushed', 8, 'across 2 projects, in your latest 5 pushes'],
    ['Merge requests', 7, 'and 2 issues opened'],
    [
      'Top projects',
      [
        'gitlab-org/gitlab 7 commits in your latest 5 pushes',
        'gitlab-org/gitaly 1 commits in your latest 5 pushes',
      ],
    ],
    ['Busiest month', 'March', 'In your latest 5 pushes'],
    ['Late-night pushes', 1, 'Made between midnight and 4am, in your latest 5 pushes'],
    ['Busiest day', 'Wednesday, March 4', '3 pushes, in your latest 5 pushes'],
    ['Longest streak', '3 days', 'of pushes in a row, in your latest 5 pushes'],
  ])
})

test('capped merge request and issue streams say the counts are at least that many', () => {
  const capped = { pushes: false, mergeRequests: true, issues: true }
  expect(gitlabSlides(activity({ capped }))[1]).toMatchObject({
    title: 'Merge requests',
    value: 7,
    detail: 'or more, and at least 2 issues opened',
  })
})

test('issues without merge requests still get the merge request slide, at zero', () => {
  expect(summary(gitlabSlides(activity({ pushes: [], mergeRequests: 0, issues: 3 })))).toEqual([
    ['Merge requests', 0, 'and 3 issues opened'],
  ])
})

test('pushes without merge requests or issues give no merge request slide', () => {
  const titles = gitlabSlides(activity({ mergeRequests: 0, issues: 0 })).map((s) => s.title)
  expect(titles).not.toContain('Merge requests')
  expect(titles).toContain('Commits pushed')
})

test('a year with no pushes, merge requests or issues gives no slides', () => {
  expect(gitlabSlides(activity({ pushes: [], mergeRequests: 0, issues: 0 }))).toEqual([])
})

type Reply = { status: number; body?: unknown; raw?: string } | 'offline'

function stubFetch(answer: (url: URL) => Reply) {
  const calls: { url: string; init: RequestInit }[] = []
  const get = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const reply = answer(new URL(url))
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(reply.raw ?? JSON.stringify(reply.body ?? []), { status: reply.status })
  }
  return { get, calls }
}

const handle = (raw: string) => {
  const h = parseHandle(raw)
  assert(h)
  return h
}

type Pages = unknown[][]

const utcOf = (local: string) => new Date(local).toISOString()

const fullPage = (n = 100) =>
  Array.from({ length: n }, (_, i) =>
    gitlabPush(`2026-05-${String((i % 28) + 1).padStart(2, '0')}T12:00:00.000Z`, 278964, 1),
  )

const streamOf = (url: URL) =>
  url.pathname.endsWith('/contributed_projects')
    ? 'projects'
    : url.searchParams.get('action') === 'pushed'
      ? 'pushes'
      : url.searchParams.get('target_type') === 'merge_request'
        ? 'mergeRequests'
        : 'issues'

const gitlab = ({
  user = gitlabUser as unknown,
  pushes = [
    [
      gitlabPush(utcOf('2026-03-02T01:30:00'), 278964, 3),
      gitlabBranchDeleted(utcOf('2026-03-02T01:40:00')),
      gitlabPush(utcOf('2026-03-03T10:00:00'), 2009901, 1),
      gitlabPush(utcOf('2026-04-03T10:00:00'), 99999999, 4),
    ],
  ] as Pages,
  mergeRequests = [[gitlabOpened('MergeRequest', '2026-12-01T21:50:25.059Z')]] as Pages,
  issues = [
    [
      gitlabOpened('Issue', '2026-11-28T13:06:46.364Z'),
      gitlabOpened('Issue', '2026-11-25T23:02:57.789Z'),
    ],
  ] as Pages,
  projects = [gitlabProjects] as Pages,
} = {}) =>
  stubFetch((url) => {
    if (url.pathname === '/api/v4/users') return { status: 200, body: user }
    const pages = { pushes, mergeRequests, issues, projects }[streamOf(url)]
    return { status: 200, body: pages[Number(url.searchParams.get('page')) - 1] ?? [] }
  })

test("a lookup asks for the user, the year's pushes, merge requests and issues, and project names, nothing else", async () => {
  const { get, calls } = gitlab()
  const slides = await fetchGitlab(handle('stanhu'), 2026, get)
  const events = 'https://gitlab.com/api/v4/users/64248/events?after=2025-12-31&before=2027-01-01'
  expect(calls.map((c) => c.url).sort()).toEqual([
    'https://gitlab.com/api/v4/users/64248/contributed_projects?simple=true&per_page=100&page=1',
    `${events}&action=pushed&per_page=100&page=1`,
    `${events}&target_type=issue&action=created&per_page=100&page=1`,
    `${events}&target_type=merge_request&action=created&per_page=100&page=1`,
    'https://gitlab.com/api/v4/users?username=stanhu',
  ])
  expect(summary(slides)).toEqual([
    ['Commits pushed', 8, 'across 3 projects'],
    ['Merge requests', 1, 'and 2 issues opened'],
    ['Top projects', ['gitlab-org/gitlab 3 commits', 'gitlab-org/gitaly 1 commits']],
    ['Busiest month', 'March', undefined],
    ['Late-night pushes', 1, 'Made between midnight and 4am'],
  ])
})

test("push times arrive in UTC and are read on the viewer's clock", async () => {
  const tz = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const laOneThirty = '2026-03-02T09:30:00.000Z'
    const laTwoThirty = '2026-03-02T10:30:00.000Z'
    const laPreviousEvening = '2026-03-02T01:30:00.000Z'
    const { get } = gitlab({
      pushes: [[gitlabPush(laOneThirty), gitlabPush(laTwoThirty), gitlabPush(laPreviousEvening)]],
    })
    const slides = await fetchGitlab(handle('stanhu'), 2026, get)
    expect(slides.find((s) => s.title === 'Late-night pushes')).toMatchObject({ value: 2 })
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('every request sends no credentials, skips the cache, refuses redirects and has a deadline', async () => {
  const { get, calls } = gitlab()
  await fetchGitlab(handle('stanhu'), 2026, get)
  expect(calls).toHaveLength(5)
  for (const { init } of calls) {
    expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' })
    expect(init.signal).toBeInstanceOf(AbortSignal)
  }
})

test('events are read with the id GitLab returns, whatever letter case was typed', async () => {
  const { get, calls } = gitlab()
  await fetchGitlab(handle('StanHu'), 2026, get)
  expect(calls[0]?.url).toBe('https://gitlab.com/api/v4/users?username=StanHu')
  expect(
    calls.slice(1).every((c) => c.url.startsWith('https://gitlab.com/api/v4/users/64248/')),
  ).toBe(true)
})

test('an unknown user says so and asks for no events', async () => {
  const { get, calls } = gitlab({ user: [] })
  await expect(fetchGitlab(handle('nobody-here'), 2026, get)).rejects.toThrow(
    'No GitLab user named nobody-here. Check the spelling.',
  )
  expect(calls).toHaveLength(1)
})

test('a year with no public events says a private profile may hide it', async () => {
  const { get } = gitlab({ pushes: [[]], mergeRequests: [[]], issues: [[]] })
  await expect(fetchGitlab(handle('StanHu'), 2026, get)).rejects.toThrow(
    'No public GitLab activity for stanhu in 2026. A private profile hides it.',
  )
})

test('a year whose pushes carried no commits, with no merge requests or issues, says there is no activity', async () => {
  const { get } = gitlab({
    pushes: [[gitlabBranchDeleted(utcOf('2026-03-02T10:00:00'))]],
    mergeRequests: [[]],
    issues: [[]],
  })
  await expect(fetchGitlab(handle('stanhu'), 2026, get)).rejects.toThrow(
    'No public GitLab activity for stanhu in 2026. A private profile hides it.',
  )
})

test('a year with only merge requests still makes a wrap', async () => {
  const { get } = gitlab({ pushes: [[]], issues: [[]] })
  expect(summary(await fetchGitlab(handle('stanhu'), 2026, get))).toEqual([
    ['Merge requests', 1, 'and 0 issues opened'],
  ])
})

test('pushes stop at the first short page', async () => {
  const { get, calls } = gitlab({ pushes: [fullPage(), fullPage(99), fullPage()] })
  await fetchGitlab(handle('stanhu'), 2026, get)
  expect(calls.filter((c) => c.url.includes('action=pushed'))).toHaveLength(2)
})

test('a full page is followed by one more request, which may be empty', async () => {
  const { get, calls } = gitlab({ pushes: [fullPage()] })
  const slides = await fetchGitlab(handle('stanhu'), 2026, get)
  expect(calls.filter((c) => c.url.includes('action=pushed'))).toHaveLength(2)
  expect(slides[0]).toMatchObject({ value: 100, detail: 'across 1 project' })
})

const heavy = () => {
  const pages = (item: () => unknown) =>
    Array.from({ length: 12 }, () => Array.from({ length: 100 }, item))
  const opened = pages(() => gitlabOpened('MergeRequest', '2026-06-01T10:00:00Z'))
  let id = 0
  return gitlab({
    pushes: Array.from({ length: 12 }, () => fullPage()),
    mergeRequests: opened,
    issues: opened,
    projects: pages(() => ({ id: ++id, path_with_namespace: `group/project-${id}` })),
  })
}

test('a heavy year reads at most 5 push pages and 3 pages of merge requests and of issues, 14 requests in all', async () => {
  const { get, calls } = heavy()
  const slides = await fetchGitlab(handle('stanhu'), 2026, get)
  expect(calls.filter((c) => c.url.includes('action=pushed'))).toHaveLength(5)
  expect(calls.filter((c) => c.url.includes('target_type=merge_request'))).toHaveLength(3)
  expect(calls.filter((c) => c.url.includes('target_type=issue'))).toHaveLength(3)
  expect(calls).toHaveLength(14)
  expect(summary(slides).slice(0, 2)).toEqual([
    ['Commits pushed', 500, 'across 1 project, in your latest 500 pushes'],
    ['Merge requests', 300, 'or more, and at least 300 issues opened'],
  ])
})

test('project names are read from at most two pages', async () => {
  const many = Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    path_with_namespace: `group/project-${i}`,
  }))
  const { get, calls } = gitlab({ projects: [many, many, many] })
  await fetchGitlab(handle('stanhu'), 2026, get)
  expect(calls.filter((c) => c.url.includes('contributed_projects'))).toHaveLength(2)
})

test('every URL a lookup requests is under the users API and carries only the username or id and the year', async () => {
  const { get, calls } = heavy()
  await fetchGitlab(handle('stanhu'), 2026, get)
  const allowed: Record<string, RegExp> = {
    username: /^stanhu$/,
    after: /^2025-12-31$/,
    before: /^2027-01-01$/,
    action: /^(pushed|created)$/,
    target_type: /^(merge_request|issue)$/,
    simple: /^true$/,
    per_page: /^100$/,
    page: /^\d+$/,
  }
  for (const { url } of calls) {
    const u = new URL(url)
    expect(`${u.origin}${u.pathname}`).toMatch(
      /^https:\/\/gitlab\.com\/api\/v4\/users(\/64248\/(events|contributed_projects))?$/,
    )
    for (const [key, value] of u.searchParams) {
      expect(Object.keys(allowed)).toContain(key)
      expect(value).toMatch(allowed[key] ?? /./)
    }
  }
})

test.each([
  [401, 'GitLab now needs a sign-in for this lookup.'],
  [429, 'GitLab limits lookups without a sign-in, and the limit is used up. Try again later.'],
  [502, 'GitLab answered with error 502. Try again later.'],
])('a %i on the user lookup is reported and asks for no events', async (status, message) => {
  const { get, calls } = stubFetch(() => ({ status, body: { message: 'x' } }))
  await expect(fetchGitlab(handle('stanhu'), 2026, get)).rejects.toThrow(message)
  expect(calls).toHaveLength(1)
})

test('a network failure says GitLab could not be reached', async () => {
  const { get } = stubFetch(() => 'offline')
  await expect(fetchGitlab(handle('stanhu'), 2026, get)).rejects.toThrow(
    "Couldn't reach GitLab. Check your connection and try again.",
  )
})

test('an answer that is not JSON is reported as unreadable, not as a parser error', async () => {
  const { get } = stubFetch(() => ({ status: 200, raw: '<html>Sign in</html>' }))
  await expect(fetchGitlab(handle('stanhu'), 2026, get)).rejects.toThrow(
    "GitLab sent an answer this page can't read. Try again later.",
  )
})

const push = gitlabPush('2026-03-02T10:00:00.000Z')

test.each([
  ['a user lookup that is not a list', { username: 'stanhu', id: 64248 }, {}],
  ['a user that is not an object', ['stanhu'], {}],
  ['a user without an id', [{ username: 'stanhu' }], {}],
  ['a user with a fractional id', [{ username: 'stanhu', id: 1.5 }], {}],
  ['a user lookup that found someone else', [{ username: 'stanhux', id: 1 }], {}],
  ['an event page that is not a list', gitlabUser, { pushes: [{ message: 'x' }] }],
  ['a push without push data', gitlabUser, { pushes: [[{ ...push, push_data: null }]] }],
  [
    'a push with a negative commit count',
    gitlabUser,
    { pushes: [[gitlabPush('2026-03-02T10:00:00Z', 1, -1)]] },
  ],
  ['a push without a project', gitlabUser, { pushes: [[{ ...push, project_id: '278964' }]] }],
  [
    'a push with an impossible date',
    gitlabUser,
    { pushes: [[gitlabPush('2026-99-99T99:99:99Z')]] },
  ],
  ['a push without a date', gitlabUser, { pushes: [[{ ...push, created_at: 5 }]] }],
  ['a merge request that is not an object', gitlabUser, { mergeRequests: [[null]] }],
  ['a project without a path', gitlabUser, { projects: [[{ id: 278964 }]] }],
  ['a project without an id', gitlabUser, { projects: [[{ path_with_namespace: 'a/b' }]] }],
])('%s is reported as an answer the page cannot read', async (_, user, streams) => {
  const { get } = gitlab({ user, ...(streams as Record<string, Pages>) })
  await expect(fetchGitlab(handle('stanhu'), 2026, get)).rejects.toThrow(
    "GitLab sent an answer this page can't read. Try again later.",
  )
})

const hangsUntilAborted = (calls: RequestInit[]) => (_: string, init: RequestInit) => {
  calls.push(init)
  return new Promise<Response>((_, reject) => {
    if (init.signal?.aborted) reject(init.signal.reason)
    init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
  })
}

test('a request GitLab never answers gives up after 15 seconds and says GitLab could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const calls: RequestInit[] = []
    const lookup = expect(
      fetchGitlab(handle('stanhu'), 2026, hangsUntilAborted(calls)),
    ).rejects.toThrow("Couldn't reach GitLab. Check your connection and try again.")
    await vi.advanceTimersByTimeAsync(14_999)
    expect(calls[0]?.signal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test('an answer whose body stalls past 15 seconds says GitLab could not be reached', async () => {
  vi.useFakeTimers()
  try {
    const stallsBody = async (_: string, init: RequestInit) =>
      new Response(
        new ReadableStream({
          start: (body) =>
            init.signal?.addEventListener('abort', () => body.error(init.signal?.reason)),
        }),
      )
    const lookup = expect(fetchGitlab(handle('stanhu'), 2026, stallsBody)).rejects.toThrow(
      "Couldn't reach GitLab. Check your connection and try again.",
    )
    await vi.advanceTimersByTimeAsync(15_000)
    await lookup
  } finally {
    vi.useRealTimers()
  }
})

test('the first failing stream stops the others: requests in flight are cancelled and no new page is asked for', async () => {
  const { get, calls } = gitlab({
    mergeRequests: Array.from({ length: 3 }, () => fullPage()),
    issues: Array.from({ length: 3 }, () => fullPage()),
  })
  const failing = (url: string, init: RequestInit) =>
    url.includes('action=pushed')
      ? Promise.resolve(new Response('{}', { status: 502 }))
      : get(url, init)
  await expect(fetchGitlab(handle('stanhu'), 2026, failing)).rejects.toThrow(
    'GitLab answered with error 502. Try again later.',
  )
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(calls.filter((c) => c.url.includes('page=2'))).toEqual([])
  expect(calls.every((c) => c.init.signal?.aborted)).toBe(true)
})

test("every URL a lookup requests is allowed by the build's connect-src", async () => {
  const { get, calls } = heavy()
  await fetchGitlab(handle('stanhu'), 2026, get)
  const sources = (/connect-src ([^;]*)/.exec(cspFor(undefined).join('; '))?.[1] ?? '').split(' ')
  // CSP path rules: a source ending in / matches as a prefix, any other must equal the path; the query is ignored.
  const allowed = (url: string) => {
    const bare = url.split('?')[0] ?? url
    return sources.some((s) => (s.endsWith('/') ? bare.startsWith(s) : bare === s))
  }
  expect(calls.map((c) => c.url).filter((u) => !allowed(u))).toEqual([])
})
