// @vitest-environment jsdom

import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { FaqPage } from './FaqPage'
import { HowToDoorDash } from './HowToDoorDash'
import { HowToNetflix } from './HowToNetflix'
import { HowToUber } from './HowToUber'
import { PrivacyPage } from './PrivacyPage'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

test.each<[string, () => ReactNode]>([
  ['the DoorDash guide', () => <HowToDoorDash />],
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
        .filter((code) => /^[.,;:!?)]/.test(code.nextSibling?.textContent ?? ''))
        .map((code) => `${code.textContent}${code.nextSibling?.textContent?.slice(0, 20)}`),
    ).toEqual([])
  },
)
