// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, inject, test } from 'vitest'

import { TEST_UMAMI_ID } from './builtSite.setup'
import { cspFor } from './csp'

const site = inject('builtSite')
const pages = ['index.html', 'faq/index.html', 'privacy/index.html']

const parse = (dir: string, file: string) =>
  new DOMParser().parseFromString(readFileSync(join(dir, file), 'utf8'), 'text/html')

describe.each([
  { build: 'with an Umami ID', dir: site.counted, id: TEST_UMAMI_ID, promise: 'page counts only' },
  { build: 'without an Umami ID', dir: site.uncounted, id: '', promise: 'no tracking' },
])('the site built $build', ({ dir, id, promise }) => {
  test.each(pages)('%s ships its header and footer as HTML, true to the build', (file) => {
    const body = parse(dir, file).body
    expect(body.querySelector('header nav[aria-label="Site"]')).not.toBeNull()
    expect(body.querySelector('footer')?.textContent).toContain(
      `No accounts, no cookies, ${promise}.`,
    )
  })

  test.each(pages)('%s carries the CSP from cspFor() before anything it governs', (file) => {
    const head = parse(dir, file).head
    const csp = head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')
    expect(csp).toHaveLength(1)
    expect(csp[0]?.getAttribute('content')).toBe(cspFor(id))
    // A meta CSP covers only what comes after it.
    expect(head.querySelector('meta[charset] + meta')).toBe(csp[0])
  })

  test.each(pages)('%s has no inline script or style, so the CSP needs no hashes', (file) => {
    const doc = parse(dir, file)
    const inlineScripts = [...doc.querySelectorAll('script')].filter(
      (s) => !s.src && s.type !== 'application/ld+json',
    )
    expect(inlineScripts.map((s) => s.outerHTML)).toEqual([])
    expect([...doc.querySelectorAll('style')].map((s) => s.outerHTML)).toEqual([])
    expect([...doc.querySelectorAll('[style]')].map((e) => e.outerHTML)).toEqual([])
  })
})

test.each([
  ['faq.html', 'faq/'],
  ['privacy.html', 'privacy/'],
])('the old %s address sends visitors on to %s', (file, to) => {
  const doc = parse(site.counted, file)
  expect(doc.querySelector('meta[http-equiv="refresh"]')?.getAttribute('content')).toBe(
    `0; url=${to}`,
  )
  expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
    `https://openwrapped.com/${to}`,
  )
  expect(doc.querySelector('script')).toBeNull()
})
