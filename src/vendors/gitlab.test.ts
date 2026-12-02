import { expect, test } from 'vitest'

import type { Slide } from '../domain'
import { type Activity, gitlabSlides, parseHandle } from './gitlab'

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

const at = (iso: string) => new Date(iso)

const activity = (overrides: Partial<Activity> = {}): Activity => ({
  pushes: [
    { at: at('2026-03-02T01:30:00Z'), project: 1, commits: 3 },
    { at: at('2026-03-03T10:00:00Z'), project: 1, commits: 1 },
    { at: at('2026-03-04T10:00:00Z'), project: 1, commits: 2 },
    { at: at('2026-03-04T11:00:00Z'), project: 2, commits: 1 },
    { at: at('2026-03-04T12:00:00Z'), project: 1, commits: 1 },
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

test('push times are read on the viewer clock, so the same push is late-night only where it is after midnight', () => {
  // TZ=UTC in pnpm test: 01:30Z is 1:30am here.
  const slides = gitlabSlides(
    activity({ pushes: [{ at: at('2026-03-02T09:30:00+08:00'), project: 1, commits: 1 }] }),
  )
  expect(slides.find((s) => s.title === 'Late-night pushes')).toMatchObject({ value: 1 })
})

test('a project GitLab gave no name for is left out of the ranking but still counted', () => {
  const slides = gitlabSlides(activity({ projectNames: new Map([[2, 'gitlab-org/gitaly']]) }))
  expect(summary(slides).slice(0, 3)).toEqual([
    ['Commits pushed', 8, 'across 2 projects'],
    ['Merge requests', 7, 'and 2 issues opened'],
    ['Top projects', ['gitlab-org/gitaly 1 commits']],
  ])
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
        { at: at('2026-03-02T01:30:00Z'), project: 1, commits: 0 },
        { at: at('2026-05-02T10:00:00Z'), project: 2, commits: 2 },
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
