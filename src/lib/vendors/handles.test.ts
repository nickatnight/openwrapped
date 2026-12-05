import { expect, test } from 'vitest'

import {
  parseBlueskyHandle,
  parseGithubHandle,
  parseGitlabHandle,
  parseHackerNewsHandle,
} from './handles'

test.each([
  'https://github.com/torvalds',
  'http://github.com/torvalds',
  'github.com/torvalds/',
  'https://www.github.com/torvalds',
  'https://github.com/torvalds?tab=repositories',
  'https://github.com/torvalds#top',
  '  https://github.com/torvalds  ',
  '@torvalds',
  'torvalds/',
])('%j looks up the GitHub handle torvalds', (raw) => {
  expect(parseGithubHandle(raw)).toBe('torvalds')
})

test.each([
  'https://gitlab.com/tanuki',
  'gitlab.com/tanuki/',
  'https://www.gitlab.com/tanuki?tab=x',
  'https://gitlab.com/tanuki#activity',
  '@tanuki',
  'tanuki/',
])('%j looks up the GitLab username tanuki', (raw) => {
  expect(parseGitlabHandle(raw)).toBe('tanuki')
})

test.each([
  'https://news.ycombinator.com/user?id=dang',
  'news.ycombinator.com/user?id=dang',
  'https://www.news.ycombinator.com/user?id=dang',
  '@dang',
])('%j looks up the Hacker News username dang', (raw) => {
  expect(parseHackerNewsHandle(raw)).toBe('dang')
})

test.each([
  'https://bsky.app/profile/name.bsky.social',
  'bsky.app/profile/name.bsky.social/',
  'https://www.bsky.app/profile/name.bsky.social',
  '@name.bsky.social',
  'name.bsky.social/',
])('%j looks up the Bluesky handle name.bsky.social', (raw) => {
  expect(parseBlueskyHandle(raw)).toBe('name.bsky.social')
})

test.each([
  'github.com/torvalds/linux',
  'https://github.com/torvalds/linux',
  'https://example.com/torvalds',
  'https://gitlab.com/torvalds',
  'https://github.com/',
  'github.com',
])('%j is not a GitHub handle', (raw) => {
  expect(parseGithubHandle(raw)).toBeUndefined()
})

test.each(['https://gitlab.com/tanuki/project', 'https://github.com/tanuki'])(
  '%j is not a GitLab username',
  (raw) => {
    expect(parseGitlabHandle(raw)).toBeUndefined()
  },
)

test.each(['https://news.ycombinator.com/item?id=1', 'https://news.ycombinator.com/user'])(
  '%j is not a Hacker News username',
  (raw) => {
    expect(parseHackerNewsHandle(raw)).toBeUndefined()
  },
)

test.each([
  'https://bsky.app/profile/name.bsky.social/post/3k',
  'https://example.com/profile/name.bsky.social',
])('%j is not a Bluesky handle', (raw) => {
  expect(parseBlueskyHandle(raw)).toBeUndefined()
})
