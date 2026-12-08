// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, assert, expect, test, vi } from 'vitest'

import { Layout } from '@/layouts/Layout'
import { handleSources } from '@/lib/vendors/handles'

import { FaqPage } from './FaqPage'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const answerTo = (question: string) =>
  screen.getByRole('heading', { level: 2, name: question }).nextElementSibling as HTMLElement

test('the FAQ is titled for when to read it, and its hero holds only the title and the way to make a wrap', () => {
  render(<FaqPage />)
  const title = screen.getByRole('heading', { level: 1 })
  expect(title.textContent).toBe('Before you drop a file.')
  const hero = title.parentElement
  assert(hero)
  expect(hero.querySelector('.lede')).toBeNull()
  expect(
    within(hero)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Make your wrap'])
})

test('each handle answer points to the form by its label, not by where it sits', () => {
  render(<FaqPage />)
  for (const { name } of handleSources)
    expect(answerTo(`How does the ${name} wrap work?`).textContent).toContain(
      'under "Or try it with your handle"',
    )
})

test('the FAQ has one title and a heading for each question', () => {
  render(<FaqPage />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'What is OpenWrapped?',
    'Which services work?',
    'How do I get my data?',
    'How does the GitHub wrap work?',
    'How does the GitLab wrap work?',
    'How does the Hacker News wrap work?',
    'How does the Bluesky wrap work?',
    'Are my files uploaded anywhere?',
    'Which browsers can make the video?',
    'Why only 2026?',
    'What does the analytics collect?',
    'Is it free?',
  ])
})

test('the services answer names every supported service in a sentence and links each guide', () => {
  render(<FaqPage />)
  const answer = answerTo('Which services work?')
  const base = import.meta.env.BASE_URL
  expect(answer.textContent).toBe(
    'These, for now: Netflix, Uber, DoorDash, Eventbrite, Lyft, GitHub, GitLab, Hacker News, and Bluesky.',
  )
  expect(
    within(answer)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([
    ['Netflix', `${base}how-to/netflix/`],
    ['Uber', `${base}how-to/uber/`],
    ['DoorDash', `${base}how-to/doordash/`],
    ['Eventbrite', `${base}how-to/eventbrite/`],
    ['Lyft', `${base}how-to/lyft/`],
    ['Hacker News', `${base}how-to/hacker-news/`],
    ['Bluesky', `${base}how-to/bluesky/`],
  ])
})

test('the services answer shows the last card of each guided sample, Lyft and Bluesky included, and names them', () => {
  render(<FaqPage />)
  const figure = answerTo('Which services work?').nextElementSibling as HTMLElement
  const base = import.meta.env.BASE_URL
  expect(
    within(figure)
      .getAllByRole('img')
      .map((img) => img.getAttribute('src')),
  ).toEqual(
    ['netflix', 'uber', 'doordash', 'eventbrite', 'lyft', 'hacker-news', 'bluesky'].map(
      (dir) => `${base}samples/${dir}/end.webp`,
    ),
  )
  expect(figure.querySelector('figcaption')?.textContent).toBe(
    'The last cards of sample Netflix, Uber, DoorDash, Eventbrite, Lyft, Hacker News and Bluesky wraps.',
  )
})

test('the FAQ points to each guide and to the privacy page, and says every handle source needs no export', () => {
  render(<FaqPage />)
  const base = import.meta.env.BASE_URL
  expect(
    within(answerTo('How do I get my data?'))
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([
    ['Netflix', `${base}how-to/netflix/`],
    ['Uber', `${base}how-to/uber/`],
    ['DoorDash', `${base}how-to/doordash/`],
    ['Eventbrite', `${base}how-to/eventbrite/`],
    ['Lyft', `${base}how-to/lyft/`],
    ['Hacker News', `${base}how-to/hacker-news/`],
    ['Bluesky', `${base}how-to/bluesky/`],
  ])
  expect(answerTo('How do I get my data?').textContent).not.toMatch(/don't need to unzip/)
  expect(answerTo('How do I get my data?').textContent).toMatch(
    /lets you download the file when it's ready/,
  )
  expect(answerTo('How do I get my data?').textContent).not.toMatch(/email/i)
  expect(answerTo('How do I get my data?').textContent).toMatch(
    /GitHub, GitLab, Hacker News, and Bluesky don't need an export\. Type your handle instead\./,
  )
  for (const { name } of handleSources)
    expect(answerTo('How do I get my data?').textContent).toContain(name)
  expect(
    within(answerTo('What does the analytics collect?')).getByRole('link').getAttribute('href'),
  ).toBe(`${import.meta.env.BASE_URL}privacy/`)
})

test('the FAQ page has no axe violations, with page counting on and off', async () => {
  const violations = async () =>
    // jsdom never loads the clip, so axe's media preload would wait out its 10s timeout.
    (await axe.run(document.body, { preload: { assets: ['cssom'] } })).violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    )
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(
    <Layout page="faq">
      <FaqPage />
    </Layout>,
  )
  expect(screen.getByText(/umami cloud/i)).toBeTruthy()
  expect(await violations()).toEqual([])

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(
    <Layout page="faq">
      <FaqPage />
    </Layout>,
  )
  expect(await violations()).toEqual([])
})

test('the analytics answer names Umami only when page counting is on', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(<FaqPage />)
  expect(answerTo('What does the analytics collect?').textContent).toMatch(
    /Umami Cloud.*one visitor for about a month.*no cookies/,
  )

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(<FaqPage />)
  expect(answerTo('What does the analytics collect?').textContent).toMatch(/^Nothing\./)
  expect(screen.queryByText(/umami/i)).toBeNull()
})

test('the analytics answer says opening a guide records its path, only when counting is on', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(<FaqPage />)
  const counted = answerTo('What does the analytics collect?')
  expect(counted.textContent).toMatch(
    /A how-to guide counts like any page, so opening one records its path, such as \/how-to\/uber\/ for the Uber guide\./,
  )
  expect(within(counted).getByText('/how-to/uber/').tagName).toBe('CODE')
  expect(counted.textContent).not.toMatch(/which services you used/)

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(<FaqPage />)
  expect(answerTo('What does the analytics collect?').textContent).not.toMatch(/how-to|path/)
})

test('the GitHub answer says only public activity counts and why commits can differ from the graph', () => {
  render(<FaqPage />)
  const answer = answerTo('How does the GitHub wrap work?').textContent
  expect(answer).toMatch(/only public activity/i)
  expect(answer).toMatch(/contribution graph/)
  expect(answer).toMatch(/every fork or mirror/)
  expect(answer).toMatch(/two lookups a minute/)
  expect(answer).toMatch(/tries again by itself, up to twice/)
  expect(answer).toMatch(/latest 200/)
  expect(answer).toMatch(
    /only if it's in a repo you own, or in one you opened a pull request to in \d{4}\./,
  )
  expect(answer).toMatch(/its wrap shows without asking GitHub/)
})

test('the GitLab answer says only public gitlab.com activity counts, and that pushes count every commit they carry', () => {
  render(<FaqPage />)
  const answer = answerTo('How does the GitLab wrap work?').textContent
  expect(answer).toMatch(/only public activity counts/i)
  expect(answer).toMatch(/private profile/)
  expect(answer).toMatch(/not self-managed GitLab/)
  expect(answer).toMatch(/every commit in each push/)
  expect(answer).toMatch(
    /If you pushed 500 or more times in the year, the cards use your latest 500 pushes/,
  )
  expect(answer).toMatch(/each hour.*up to 14 .*If you hit the limit, try again later/)
})

test('the Hacker News answer says who runs HN Search, that case matters, what is never read, and links the guide', () => {
  render(<FaqPage />)
  const answer = answerTo('How does the Hacker News wrap work?')
  expect(answer.textContent).toMatch(/Hacker News Search, which Algolia runs/)
  expect(answer.textContent).toMatch(/same capitals/)
  expect(answer.textContent).toMatch(/never the text/)
  expect(answer.textContent).toMatch(/dead and deleted/)
  expect(answer.textContent).toMatch(/latest 5,000/)
  expect(answer.textContent).toMatch(/10,000 requests an hour/)
  expect(
    within(answer)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([['Hacker News guide', `${import.meta.env.BASE_URL}how-to/hacker-news/`]])
})

test('the Bluesky answer says who runs the AppView, what is read and left out, the opt-out, and links the guide', () => {
  render(<FaqPage />)
  const answer = answerTo('How does the Bluesky wrap work?')
  expect(answer.textContent).toMatch(/Bluesky Social PBC runs it at public\.api\.bsky\.app/)
  expect(answer.textContent).toMatch(/full handle/)
  expect(answer.textContent).toMatch(/public posts and replies/)
  expect(answer.textContent).toMatch(/leaves out your reposts of other people's posts/)
  expect(answer.textContent).toMatch(/as of today/)
  expect(answer.textContent).toMatch(/people who aren't signed in/)
  expect(answer.textContent).toMatch(/stops after 20 requests/)
  expect(
    within(answer)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]),
  ).toEqual([['Bluesky guide', `${import.meta.env.BASE_URL}how-to/bluesky/`]])
})

test('the intro names Hacker News and Bluesky beside GitHub and GitLab', () => {
  render(<FaqPage />)
  expect(answerTo('What is OpenWrapped?').textContent).toMatch(
    /your public GitHub, GitLab, Hacker News or Bluesky activity/,
  )
})

test('the uploads answer says a GitHub lookup sends the handle, and the policy allows only what the build allows', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(<FaqPage />)
  const counted = answerTo('Are my files uploaded anywhere?').textContent
  expect(counted).toMatch(
    /A lookup sends the handle you type to the one service you picked: GitHub, GitLab, Bluesky or Hacker News Search, which Algolia runs\./,
  )
  expect(counted).toMatch(/sees your IP address and that the request came from OpenWrapped/)
  expect(counted).toMatch(
    /only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs and Umami's page counter\./,
  )

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(<FaqPage />)
  const uncounted = answerTo('Are my files uploaded anywhere?').textContent
  expect(uncounted).toMatch(
    /only exceptions are the GitHub, GitLab, Bluesky and Hacker News Search APIs\./,
  )
  expect(uncounted).not.toMatch(/umami/i)
})

test('the is-it-free answer says free, MIT and independent, and leaves the trademark notice to the footer', () => {
  render(<FaqPage />)
  const answer = answerTo('Is it free?').textContent
  expect(answer).toBe(
    "It's free and open source under the MIT license. It's an independent project.",
  )
  expect(screen.getByRole('main').textContent).not.toMatch(/affiliated|trademark/i)
})

test.each([
  ['What is OpenWrapped?', 'video'],
  ['Which services work?', 'img'],
  ['How does the GitHub wrap work?', 'img'],
  ['How does the GitLab wrap work?', 'img'],
  ['How does the Hacker News wrap work?', 'img'],
  ['How does the Bluesky wrap work?', 'img'],
  ['Are my files uploaded anywhere?', 'li'],
])('the answer to "%s" has the picture that answers it beside it', (question, part) => {
  render(<FaqPage />)
  const proof = answerTo(question).nextElementSibling
  expect(proof?.tagName).toBe('FIGURE')
  expect(proof?.querySelector(part)).not.toBeNull()
})

test('the FAQ opens with a Make your wrap button before the first question', () => {
  render(<FaqPage />)
  const button = screen.getByRole('link', { name: 'Make your wrap' })
  expect(button.getAttribute('href')).toBe(import.meta.env.BASE_URL)
  const first = screen.getAllByRole('heading', { level: 2 })[0]
  expect(
    first && button.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
})

test('the uploads answer lets you pick what you do and see what leaves the tab, beside the page policy', () => {
  render(<FaqPage />)
  const proof = answerTo('Are my files uploaded anywhere?').nextElementSibling as HTMLElement
  const picker = within(proof).getByRole('group', { name: 'Pick what you do on the site' })
  expect(within(picker).getAllByRole('radio')).toHaveLength(7)
  const lookups = [...picker.querySelectorAll('.answer')].slice(1, 5)
  for (const answer of lookups)
    expect(answer.textContent).toMatch(/, which also sees your IP address\.$/)
  expect(within(proof).getByText(/the only outside servers it may connect to/)).toBeTruthy()
})
