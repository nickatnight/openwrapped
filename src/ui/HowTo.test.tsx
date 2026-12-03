// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, assert, expect, test, vi } from 'vitest'

import { FaqPage } from './FaqPage'
import { HowToBluesky } from './HowToBluesky'
import { HowToDoorDash } from './HowToDoorDash'
import { HowToHackerNews } from './HowToHackerNews'
import { HowToNetflix } from './HowToNetflix'
import { HowToUber } from './HowToUber'
import { PrivacyPage } from './PrivacyPage'

// The first text after the code in document order, so a chip inside a link or emphasis is still checked.
const textAfter = (code: Element) => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  walker.currentNode = code
  let next = walker.nextNode()
  while (next && code.contains(next)) next = walker.nextNode()
  return next?.textContent ?? ''
}

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

test.each<[string, () => ReactNode]>([
  ['the Bluesky guide', () => <HowToBluesky />],
  ['the DoorDash guide', () => <HowToDoorDash />],
  ['the Hacker News guide', () => <HowToHackerNews />],
  ['the Netflix guide', () => <HowToNetflix />],
  ['the Uber guide', () => <HowToUber />],
  ['the privacy page', () => <PrivacyPage />],
  ['the FAQ', () => <FaqPage />],
])(
  'on %s no code is directly followed by punctuation, which a line could start with',
  (_, page) => {
    vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
    render(page())
    const codes = [...document.querySelectorAll('code')]
    expect(codes.length).toBeGreaterThan(0)
    expect(
      codes
        .filter((code) => /^[.,;:!?)\]"”’]/.test(textAfter(code)))
        .map((code) => `${code.textContent}${textAfter(code).slice(0, 20)}`),
    ).toEqual([])
  },
)

test.each<[string, () => ReactNode, string]>([
  ['the Bluesky guide', () => <HowToBluesky />, 'top-hashtags'],
  ['the DoorDash guide', () => <HowToDoorDash />, 'top-restaurants'],
  ['the Hacker News guide', () => <HowToHackerNews />, 'stories'],
  ['the Netflix guide', () => <HowToNetflix />, 'late-night-sessions'],
  ['the Uber guide', () => <HowToUber />, 'rides-taken'],
])(
  '%s opens with a Make your wrap button and the example card its data becomes',
  (_, page, card) => {
    render(page())
    const base = import.meta.env.BASE_URL
    const buttons = screen.getAllByRole('link', { name: 'Make your wrap' })
    expect(buttons.map((a) => a.getAttribute('href'))).toEqual([base, base])
    const [first] = buttons
    const firstSection = screen.getAllByRole('heading', { level: 2 })[0]
    assert(first && firstSection)
    expect(
      first.compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const image = screen.getByRole('img', { name: /^Example card: / })
    expect(image.getAttribute('src')).toBe(`${base}samples/${card}.webp`)
    expect(
      image.compareDocumentPosition(firstSection) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect([image.getAttribute('width'), image.getAttribute('height')]).toEqual(['432', '768'])
    expect(image.getAttribute('decoding')).toBe('async')
    const closing = screen.getByRole('heading', {
      level: 2,
      name: 'Make your wrap',
    }).nextElementSibling
    assert(closing instanceof HTMLElement)
    expect(within(closing).queryByRole('link', { name: 'home page' })).toBeNull()
  },
)
