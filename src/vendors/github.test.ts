import { assert, expect, test, vi } from 'vitest'

import { cspFor } from '../csp'
import type { Slide } from '../domain'
import { type Activity, fetchGithub, githubSlides } from './github'
import { parseGithubHandle as parseHandle } from './handles'

test('a plain handle is accepted as typed', () => {
  expect(parseHandle('octocat')).toBe('octocat')
  expect(parseHandle('Mona-Lisa-1')).toBe('Mona-Lisa-1')
})

test('one leading @ and surrounding spaces are dropped', () => {
  expect(parseHandle('  @octocat ')).toBe('octocat')
})

test('a 39-character handle is accepted and a 40-character one is not', () => {
  expect(parseHandle('a'.repeat(39))).toBe('a'.repeat(39))
  expect(parseHandle('a'.repeat(40))).toBeUndefined()
})

test.each([
  '',
  '   ',
  '@',
  '@@octocat',
  '-a',
  'a-',
  'a--b',
  'octo cat',
  'octo/cat',
  'octo_cat',
  '../users',
])('%j is not a GitHub handle', (raw) => {
  expect(parseHandle(raw)).toBeUndefined()
})

const clock = (iso: string) => new Date(iso)

const activity = (overrides: Partial<Activity> = {}): Activity => ({
  commits: 5,
  sample: [
    { wallClock: clock('2026-03-02T01:30:00'), repo: 'octo/site' },
    { wallClock: clock('2026-03-03T10:00:00'), repo: 'octo/site' },
    { wallClock: clock('2026-03-04T10:00:00'), repo: 'octo/site' },
    { wallClock: clock('2026-03-04T11:00:00'), repo: 'octo/cli' },
    { wallClock: clock('2026-03-04T12:00:00'), repo: 'octo/site' },
  ],
  pulls: 7,
  issues: 2,
  ...overrides,
})

const summary = (slides: Slide[]) =>
  slides.map((s) =>
    s.kind === 'stat'
      ? [s.title, s.value, s.detail]
      : [s.title, s.items.map((i) => `${i.label} ${i.count} ${s.unit}`)],
  )

test('a year of activity gives commits, pull requests, top repos, late-night and fun-fact slides', () => {
  expect(summary(githubSlides(activity()))).toEqual([
    ['Commits', 5, 'across 2 repos'],
    ['Pull requests', 7, 'and 2 issues opened'],
    ['Top repos', ['octo/site 4 commits', 'octo/cli 1 commits']],
    ['Late-night commits', 1, 'Made between midnight and 4am'],
    ['Busiest day', 'Wednesday, March 4', '3 commits'],
    ['Longest streak', '3 days', 'of commits in a row'],
  ])
})

test('with more commits than the sample holds, the sampled slides say how many they cover', () => {
  const slides = githubSlides(activity({ commits: 1234 }))
  expect(summary(slides)).toEqual([
    ['Commits', 1234, 'across at least 2 repos'],
    ['Pull requests', 7, 'and 2 issues opened'],
    ['Top repos', ['octo/site 4 of your latest 5 commits', 'octo/cli 1 of your latest 5 commits']],
    ['Late-night commits', 1, 'Made between midnight and 4am, in your latest 5 commits'],
    ['Busiest day', 'Wednesday, March 4', '3 commits, in your latest 5 commits'],
    ['Longest streak', '3 days', 'of commits in a row, in your latest 5 commits'],
  ])
})

test('a truncated unique-SHA sample marks the commits slide partial without inventing a higher total', () => {
  const slides = githubSlides(activity({ truncated: true }))
  expect(summary(slides)).toEqual([
    ['Commits', 5, 'across at least 2 repos'],
    ['Pull requests', 7, 'and 2 issues opened'],
    ['Top repos', ['octo/site 4 of your latest 5 commits', 'octo/cli 1 of your latest 5 commits']],
    ['Late-night commits', 1, 'Made between midnight and 4am, in your latest 5 commits'],
    ['Busiest day', 'Wednesday, March 4', '3 commits, in your latest 5 commits'],
    ['Longest streak', '3 days', 'of commits in a row, in your latest 5 commits'],
  ])
})

test('the commits slide asks its question and late-night commits is a fun fact', () => {
  const slides = githubSlides(activity())
  expect(slides[0]).toMatchObject({ title: 'Commits', lead: 'How much did you ship?' })
  expect(slides.find((s) => s.title === 'Late-night commits')).toMatchObject({ funFact: true })
})

test('issues without pull requests still get the pull request slide, at zero', () => {
  expect(summary(githubSlides(activity({ commits: 0, sample: [], pulls: 0, issues: 3 })))).toEqual([
    ['Pull requests', 0, 'and 3 issues opened'],
  ])
})

test('pull requests and issues without commits give only the pull request slide', () => {
  expect(summary(githubSlides(activity({ commits: 0, sample: [] })))).toEqual([
    ['Pull requests', 7, 'and 2 issues opened'],
  ])
})

test('commits without pull requests or issues give no pull request slide', () => {
  const titles = githubSlides(activity({ pulls: 0, issues: 0 })).map((s) => s.title)
  expect(titles).not.toContain('Pull requests')
  expect(titles).toContain('Commits')
})

test('a year with no commits, pull requests or issues gives no slides', () => {
  expect(githubSlides({ commits: 0, sample: [], pulls: 0, issues: 0 })).toEqual([])
})

const found = (...items: unknown[]) => ({
  total_count: items.length,
  incomplete_results: false,
  items,
})
const user = found({ login: 'octocat', id: 583231, type: 'User', score: 1 })
const commitItem = (date: string, repo = 'octocat/Hello-World', sha = `sha:${repo}:${date}`) => ({
  sha,
  commit: {
    author: { name: 'The Octocat', email: 'octocat@github.com', date },
    message: 'Merge pull request #6',
  },
  repository: { full_name: repo, private: false },
})
const commitPage = (total: number, items: unknown[]) => ({
  total_count: total,
  incomplete_results: false,
  items,
})
const issueCount = (total: number) => ({ total_count: total, incomplete_results: false, items: [] })

type Reply = { status: number; body?: unknown; raw?: string } | 'offline'

function stubFetch(answer: (url: string) => Reply) {
  const calls: { url: string; accept: string | null; cache?: RequestCache }[] = []
  const get = async (url: string, init: RequestInit) => {
    calls.push({ url, accept: new Headers(init.headers).get('Accept'), cache: init.cache })
    const reply = answer(url)
    if (reply === 'offline') throw new TypeError('Failed to fetch')
    return new Response(reply.raw ?? JSON.stringify(reply.body ?? {}), { status: reply.status })
  }
  return { get, calls }
}

const handle = (raw: string) => {
  const h = parseHandle(raw)
  assert(h)
  return h
}

const fullPage = (count = 100, start = 0) =>
  Array.from({ length: count }, (_, i) => {
    const n = start + i
    return commitItem(
      `2026-05-${String((n % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
      'octocat/Hello-World',
      `c${String(n).padStart(39, '0')}`,
    )
  })

type Page = { total: number; items: unknown[] } | { status: number }

const github = (pages: Page[], prs = 3, issues = 1) =>
  stubFetch((url) => {
    if (url.includes('/search/users')) return { status: 200, body: user }
    if (url.includes('type:pr')) return { status: 200, body: issueCount(prs) }
    if (url.includes('type:issue')) return { status: 200, body: issueCount(issues) }
    const page = Number(new URL(url).searchParams.get('page'))
    const p = pages[page - 1]
    if (p && 'status' in p)
      return { status: p.status, body: { message: 'API rate limit exceeded' } }
    return { status: 200, body: p ? commitPage(p.total, p.items) : commitPage(0, []) }
  })

test("a lookup asks for the user, the year's commits and the PR and issue counts, nothing else", async () => {
  const { get, calls } = github([
    {
      total: 2,
      items: [
        commitItem('2026-03-02T01:30:00.000-08:00'),
        commitItem('2026-03-03T10:00:00.000-08:00'),
      ],
    },
  ])
  await fetchGithub(handle('octocat'), 2026, get)
  expect(calls.map((c) => c.url).sort()).toEqual([
    'https://api.github.com/search/commits?q=author:octocat+author-date:2026-01-01..2026-12-31&sort=author-date&per_page=100&page=1',
    'https://api.github.com/search/issues?q=author:octocat+type:issue+created:2026-01-01..2026-12-31&per_page=1',
    'https://api.github.com/search/issues?q=author:octocat+type:pr+created:2026-01-01..2026-12-31&per_page=1',
    'https://api.github.com/search/users?q=user:octocat&per_page=1',
  ])
  expect(calls.every((c) => c.accept === 'application/vnd.github+json')).toBe(true)
})

test("lookups ask the browser not to keep GitHub's answers, which name the handle, in its cache", async () => {
  const { get, calls } = github([{ total: 0, items: [] }])
  await fetchGithub(handle('octocat'), 2026, get)
  expect(calls.map((c) => c.cache)).toEqual(['no-store', 'no-store', 'no-store', 'no-store'])
})

test('searches use the login GitHub returns, not the letter case that was typed', async () => {
  const { get, calls } = stubFetch((url) =>
    url.includes('/search/users?q=user:OctoCat&')
      ? { status: 200, body: user }
      : { status: 200, body: url.includes('commits') ? commitPage(0, []) : issueCount(0) },
  )
  await fetchGithub(handle('OctoCat'), 2026, get)
  expect(calls.slice(1).every((c) => c.url.includes('author:octocat+'))).toBe(true)
})

test("commit times are read on the committer's clock, so a 1:30am commit anywhere is late-night", async () => {
  const { get } = github([
    {
      total: 2,
      items: [
        commitItem('2026-03-02T01:30:00.000-08:00'),
        commitItem('2026-03-03T23:00:00.000+09:00'),
      ],
    },
  ])
  const slides = await fetchGithub(handle('octocat'), 2026, get)
  expect(summary(slides)).toEqual([
    ['Commits', 2, 'across 1 repo'],
    ['Pull requests', 3, 'and 1 issue opened'],
    ['Top repos', ['octocat/Hello-World 2 commits']],
    ['Late-night commits', 1, 'Made between midnight and 4am'],
  ])
})

test('fork and mirror hits for the same SHA count once for commits and top repos', async () => {
  const sha = '7fd1a60b01f91b314f59955a4e4d4e80d8edf11d'
  const { get } = github([
    {
      total: 4,
      items: [
        commitItem('2026-03-02T10:00:00.000Z', 'octocat/Hello-World', sha),
        commitItem('2026-03-02T10:00:00.000Z', 'mirror/Hello-World', sha),
        commitItem('2026-03-03T11:00:00.000Z', 'octocat/cli', 'other-sha-0001'),
        commitItem('2026-03-03T11:00:00.000Z', 'fork/cli', 'other-sha-0001'),
      ],
    },
  ])
  const slides = await fetchGithub(handle('octocat'), 2026, get)
  expect(slides[0]).toMatchObject({ title: 'Commits', value: 2, detail: 'across 2 repos' })
  expect(slides.find((s) => s.title === 'Top repos')).toMatchObject({
    items: [
      { label: 'octocat/Hello-World', count: 1 },
      { label: 'octocat/cli', count: 1 },
    ],
    unit: 'commits',
  })
})

test('an inflated search total from forks does not raise the commits slide above unique SHAs', async () => {
  const sha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  const { get } = github([
    {
      total: 1764883,
      items: [
        commitItem('2026-03-02T10:00:00.000Z', 'torvalds/linux', sha),
        commitItem('2026-03-02T10:00:00.000Z', 'mirror-a/linux', sha),
        commitItem('2026-03-02T10:00:00.000Z', 'mirror-b/linux', sha),
      ],
    },
  ])
  const slides = await fetchGithub(handle('octocat'), 2026, get)
  // Short first page → no further pages; one unique SHA; truncated because hits < total_count.
  expect(slides[0]).toMatchObject({ title: 'Commits', value: 1, detail: 'across at least 1 repo' })
  expect(slides.find((s) => s.title === 'Top repos')).toMatchObject({
    items: [{ label: 'torvalds/linux', count: 1 }],
    unit: 'of your latest 1 commits',
  })
})

test('commit pages ask only for the pages the total needs', async () => {
  const { get, calls } = github([
    { total: 250, items: fullPage() },
    { total: 250, items: fullPage(100, 100) },
    { total: 250, items: fullPage(50, 200) },
  ])
  await fetchGithub(handle('octocat'), 2026, get)
  expect(calls.filter((c) => c.url.includes('search/commits'))).toHaveLength(3)
})

test('a short first page asks for no more, whatever the total says', async () => {
  const { get, calls } = github([{ total: 250, items: fullPage(80) }])
  await fetchGithub(handle('octocat'), 2026, get)
  expect(calls.filter((c) => c.url.includes('search/commits'))).toHaveLength(1)
})

test('after the first page, the remaining commit pages are asked for together', async () => {
  let inFlight = 0
  let most = 0
  const get = async (url: string) => {
    const pageNo = Number(new URL(url).searchParams.get('page') ?? '1')
    const later = url.includes('search/commits') && pageNo > 1
    if (later) most = Math.max(most, ++inFlight)
    await new Promise((r) => setTimeout(r, 5))
    if (later) inFlight--
    const body = url.includes('/search/users')
      ? user
      : url.includes('commits')
        ? commitPage(1234, fullPage(100, (pageNo - 1) * 100))
        : issueCount(0)
    return new Response(JSON.stringify(body))
  }
  await fetchGithub(handle('octocat'), 2026, get)
  expect(most).toBe(4)
})

test('a rate limit on a later commit page keeps the pages that arrived and says the rest is sampled', async () => {
  const { get } = github([
    { total: 1234, items: fullPage() },
    { total: 1234, items: fullPage(100, 100) },
    { status: 403 },
    { total: 1234, items: fullPage(100, 300) },
    { total: 1234, items: fullPage(100, 400) },
  ])
  const slides = await fetchGithub(handle('octocat'), 2026, get)
  expect(slides[0]).toMatchObject({ title: 'Commits', value: 200 })
  expect(slides.find((s) => s.title === 'Late-night commits')).toMatchObject({
    detail: 'Made between midnight and 4am, in your latest 200 commits',
  })
})

test('any other failure on a later commit page still fails the lookup', async () => {
  const { get } = github([
    { total: 1234, items: fullPage() },
    { status: 502 },
    { total: 1234, items: fullPage(100, 200) },
    { total: 1234, items: fullPage(100, 300) },
    { total: 1234, items: fullPage(100, 400) },
  ])
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow('GitHub answered 502.')
})

test('commit pages stop once the total is reached, without asking for an empty page', async () => {
  const { get, calls } = github([{ total: 100, items: fullPage() }])
  await fetchGithub(handle('octocat'), 2026, get)
  expect(calls.filter((c) => c.url.includes('search/commits'))).toHaveLength(1)
})

test('a heavy year reads at most five commit pages, eight requests in all, and says the rest is sampled', async () => {
  const { get, calls } = github([
    { total: 1234, items: fullPage() },
    { total: 1234, items: fullPage(100, 100) },
    { total: 1234, items: fullPage(100, 200) },
    { total: 1234, items: fullPage(100, 300) },
    { total: 1234, items: fullPage(100, 400) },
    { total: 1234, items: fullPage(100, 500) },
  ])
  const slides = await fetchGithub(handle('octocat'), 2026, get)
  expect(calls).toHaveLength(8)
  expect(slides[0]).toMatchObject({ title: 'Commits', value: 500 })
  expect(slides.find((s) => s.title === 'Late-night commits')).toMatchObject({
    detail: 'Made between midnight and 4am, in your latest 500 commits',
  })
})

test('an unknown user says so and spends no search requests', async () => {
  const { get, calls } = stubFetch(() => ({
    status: 422,
    body: { message: 'Validation Failed', errors: [{ code: 'invalid' }] },
  }))
  await expect(fetchGithub(handle('nobody-here'), 2026, get)).rejects.toThrow(
    'No GitHub user named nobody-here.',
  )
  expect(calls).toHaveLength(1)
})

test('a user search that finds no one also says there is no such user', async () => {
  const { get, calls } = stubFetch(() => ({ status: 200, body: found() }))
  await expect(fetchGithub(handle('nobody-here'), 2026, get)).rejects.toThrow(
    'No GitHub user named nobody-here.',
  )
  expect(calls).toHaveLength(1)
})

test.each([403, 429])('a %i from GitHub says the signed-out limit was hit', async (status) => {
  const { get } = stubFetch((url) =>
    url.includes('/search/users')
      ? { status: 200, body: user }
      : { status, body: { message: 'API rate limit exceeded' } },
  )
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow(
    "GitHub's limit for signed-out lookups was hit. Try again in a minute.",
  )
})

test('a rate limit on the user request spends no search requests', async () => {
  const { get, calls } = stubFetch(() => ({
    status: 403,
    body: { message: 'API rate limit exceeded' },
  }))
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow(
    "GitHub's limit for signed-out lookups was hit. Try again in a minute.",
  )
  expect(calls.map((c) => c.url)).toEqual([
    'https://api.github.com/search/users?q=user:octocat&per_page=1',
  ])
})

test('any other failing status is named', async () => {
  const { get } = stubFetch(() => ({ status: 502 }))
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow('GitHub answered 502.')
})

test('a network failure says GitHub could not be reached', async () => {
  const { get } = stubFetch(() => 'offline')
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow("Couldn't reach GitHub.")
})

test.each([
  ['a user without a login', found({ id: 1 }), commitPage(0, [])],
  ['a user that is not an object', found('octocat'), commitPage(0, [])],
  ['a user search without items', { total_count: 1 }, commitPage(0, [])],
  [
    'a user search that found someone else',
    found({ login: 'octocats', type: 'User' }),
    commitPage(0, []),
  ],
  ['a commit page without items', user, { total_count: 3 }],
  [
    'a commit without a sha',
    user,
    commitPage(1, [
      {
        commit: { author: { date: '2026-03-02T10:00:00Z' } },
        repository: { full_name: 'a/b' },
      },
    ]),
  ],
  [
    'a commit without a date',
    user,
    commitPage(1, [{ sha: 'abc', commit: { author: {} }, repository: { full_name: 'a/b' } }]),
  ],
  [
    'a commit without a repository',
    user,
    commitPage(1, [{ sha: 'abc', commit: { author: { date: '2026-03-02T10:00:00Z' } } }]),
  ],
  ['a negative total', user, commitPage(-1, [])],
  ['a fractional total', user, commitPage(1.5, [])],
  ['an impossible commit date', user, commitPage(1, [commitItem('2026-99-99T99:99:99Z')])],
])('%s is reported as an answer the page cannot read', async (_, userBody, commitsBody) => {
  const { get } = stubFetch((url) =>
    url.includes('/search/users')
      ? { status: 200, body: userBody }
      : { status: 200, body: url.includes('commits') ? commitsBody : issueCount(0) },
  )
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow(
    "GitHub sent an answer this page can't read.",
  )
})

test('an answer that is not JSON is reported as unreadable, not as a parser error', async () => {
  const { get } = stubFetch(() => ({ status: 200, raw: '<html>Unicorn!</html>' }))
  await expect(fetchGithub(handle('octocat'), 2026, get)).rejects.toThrow(
    "GitHub sent an answer this page can't read.",
  )
})

test('an organization handle says so and spends no search requests', async () => {
  const { get, calls } = stubFetch(() => ({
    status: 200,
    body: found({ login: 'github', id: 9919, type: 'Organization' }),
  }))
  await expect(fetchGithub(handle('github'), 2026, get)).rejects.toThrow(
    "github is an organization. Type a person's GitHub handle.",
  )
  expect(calls).toHaveLength(1)
})

test('a request GitHub never answers gives up after 15 seconds and says GitHub could not be reached', async () => {
  const timeout = vi
    .spyOn(AbortSignal, 'timeout')
    .mockReturnValue(AbortSignal.abort(new DOMException('timed out', 'TimeoutError')))
  try {
    const hangsUntilAborted = (_: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        if (init.signal?.aborted) reject(init.signal.reason)
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
      })
    await expect(fetchGithub(handle('octocat'), 2026, hangsUntilAborted)).rejects.toThrow(
      "Couldn't reach GitHub.",
    )
    expect(timeout).toHaveBeenCalledWith(15_000)
  } finally {
    timeout.mockRestore()
  }
})

test("every URL a lookup requests is allowed by the build's connect-src", async () => {
  const { get, calls } = github([
    { total: 1234, items: fullPage() },
    { total: 1234, items: fullPage(100, 100) },
    { total: 1234, items: fullPage(100, 200) },
    { total: 1234, items: fullPage(100, 300) },
    { total: 1234, items: fullPage(100, 400) },
  ])
  await fetchGithub(handle('octocat'), 2026, get)
  const sources = (/connect-src ([^;]*)/.exec(cspFor(undefined).join('; '))?.[1] ?? '').split(' ')
  // CSP path rules: a source ending in / matches as a prefix, any other must equal the path; the query is ignored.
  const allowed = (url: string) => {
    const bare = url.split('?')[0] ?? url
    return sources.some((s) => (s.endsWith('/') ? bare.startsWith(s) : bare === s))
  }
  expect(calls).toHaveLength(8)
  expect(calls.map((c) => c.url).filter((u) => !allowed(u))).toEqual([])
})
