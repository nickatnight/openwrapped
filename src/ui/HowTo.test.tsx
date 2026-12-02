// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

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
