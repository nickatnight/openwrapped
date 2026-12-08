// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'

import { worksWith } from '@/components/guides/GuideLinks'
import { cardText, EndFrame } from '@/components/guides/HowTo'
import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'
import { type SampleName, sampleNames, sampleSlides } from '@/lib/vendors/samples'

import { holds } from './holds'
import { Showcase } from './Showcase'

afterEach(cleanup)

const picker = () => screen.getByRole('group', { name: 'Pick a service' })
const showcase = (name: string) => {
  render(<Showcase holds={holds()} onSample={() => {}} error="" />)
  fireEvent.click(within(picker()).getByRole('radio', { name }))
}

test('the showcase shows only the picked service, and switches when another is picked', () => {
  render(<Showcase holds={holds()} onSample={() => {}} error="" />)
  const lists = () => screen.getAllByRole('list').map((l) => l.getAttribute('aria-label'))
  expect(lists()).toEqual(['The slides of a sample Netflix wrap'])
  fireEvent.click(within(picker()).getByRole('radio', { name: 'Uber' }))
  expect(lists()).toEqual(['The slides of a sample Uber wrap'])
  expect(screen.getAllByRole('img').map((i) => i.getAttribute('src'))).toEqual([
    '/samples/uber/rides-taken.webp',
    '/samples/uber/end.webp',
  ])
})

test('next to its button, the showcase says when a wrap gets Busiest day and Longest streak, in words true for every service', () => {
  render(<Showcase holds={holds()} onSample={() => {}} error="" />)
  const button = screen.getByRole('button', { name: 'See a sample wrap' })
  expect(button.previousElementSibling?.textContent).toBe(
    "Your wrap gets a Busiest day slide if you watched, rode, ordered, attended, committed, pushed or posted at least three times in one day. It gets a Longest streak slide if you did it on three days in a row. Want to see a wrap first? You don't need a file.",
  )
})

test('the showcase offers every sample wrap, in the Works with order, with Netflix picked', () => {
  render(<Showcase holds={holds()} onSample={() => {}} error="" />)
  const radios = within(picker()).getAllByRole<HTMLInputElement>('radio')
  expect(radios.map((r) => r.value)).toEqual(
    worksWith.map((s) => s.name).filter((n) => sampleNames.some((m) => m === n)),
  )
  expect([...radios.map((r) => r.value)].sort()).toEqual([...sampleNames].sort())
  expect(radios.filter((r) => r.checked).map((r) => r.value)).toEqual(['Netflix'])
})

test("the Netflix slides in the showcase read in the wrap's order, each once", () => {
  showcase('Netflix')
  const list = screen.getByRole('list', { name: 'The slides of a sample Netflix wrap' })
  expect(
    within(list)
      .getAllByRole('listitem')
      .map((li) => li.textContent),
  ).toEqual([
    'Hours watched',
    'Top shows',
    'Late-night sessions',
    'Favorite device',
    'Busiest day',
    'Longest streak',
  ])
})

test.each(sampleNames)(
  'the %s slides in the showcase are the ones its sample wrap makes, in order, each once',
  (name) => {
    showcase(name)
    const list = screen.getByRole('list', { name: `The slides of a sample ${name} wrap` })
    const titles = within(list)
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    expect(titles).toEqual([...new Set(sampleSlides(name).map((s) => s.title))])
  },
)

const guided = [...vendors, ...handleSources.filter((s) => s.guide)].map(
  (s) => s.name as SampleName,
)

test.each(guided)(
  'the %s picture in the showcase is the last card its guide shows, with the same alt text',
  (name) => {
    const { container, unmount } = render(<EndFrame name={name} />)
    const [alt, src] = ['alt', 'src'].map((a) => container.querySelector('img')?.getAttribute(a))
    unmount()
    showcase(name)
    expect(screen.getByRole('img', { name: alt ?? '' }).getAttribute('src')).toBe(src)
  },
)

test.each([
  ['Netflix', 'Hours watched', '/samples/netflix/hours-watched.webp'],
  ['Uber', 'Rides taken', '/samples/uber/rides-taken.webp'],
  ['DoorDash', 'Orders placed', '/samples/doordash/orders-placed.webp'],
  ['Eventbrite', 'Events', '/samples/eventbrite/events.webp'],
  ['Lyft', 'Rides taken', '/samples/lyft/rides-taken.webp'],
  ['Hacker News', 'Stories', '/samples/hacker-news/stories.webp'],
  ['Bluesky', 'Posts', '/samples/bluesky/posts.webp'],
  ['GitHub', 'Commits', '/samples/github/commits.webp'],
  ['GitLab', 'Commits pushed', '/samples/gitlab/commits-pushed.webp'],
] as const)(
  'the %s picture in the showcase is its first card, named by what it says',
  (name, title, src) => {
    showcase(name)
    const img = screen.getByRole('img', {
      name: `The first card of a sample ${name} wrap: ${cardText(name, title)}`,
    })
    expect(img.getAttribute('src')).toBe(src)
  },
)
