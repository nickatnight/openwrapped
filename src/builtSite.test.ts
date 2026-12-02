// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

import { describe, expect, inject, test } from 'vitest'

import { TEST_UMAMI_ID } from './builtSite.setup'
import { cspFor } from './csp'
import { staticImports } from './modulePreload'
import { optOutIds } from './optOut'

const site = inject('builtSite')
const pages = ['index.html', 'faq/index.html', 'privacy/index.html']

const parse = (dir: string, file: string) =>
  new DOMParser().parseFromString(readFileSync(join(dir, file), 'utf8'), 'text/html')

const scriptSrcs = (dir: string, file: string) =>
  [...parse(dir, file).querySelectorAll('script[src]')].map((s) => s.getAttribute('src') ?? '')
const staticScripts = (dir: string, file: string) => staticImports(dir, scriptSrcs(dir, file))
// React's production builds link every error code to this page.
const hasReact = (scripts: Map<string, string>) =>
  [...scripts.values()].some((code) => code.includes('https://react.dev/errors/'))
const gzipKb = (scripts: Map<string, string>) =>
  [...scripts.values()].reduce((sum, code) => sum + gzipSync(code).length, 0) / 1000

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

  test.each(pages)('%s declares its language and a title', (file) => {
    const doc = parse(dir, file)
    expect(doc.documentElement.lang).toBe('en')
    expect(doc.title).toMatch(/OpenWrapped/)
  })

  test.each(pages)('%s carries the CSP from cspFor() before anything it governs', (file) => {
    const head = parse(dir, file).head
    const csp = head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')
    expect(csp).toHaveLength(1)
    expect(csp[0]?.getAttribute('content')).toBe(cspFor(id))
    // A meta CSP covers only what comes after it.
    expect(head.querySelector('meta[charset] + meta')).toBe(csp[0])
  })

  test.each(pages)(
    '%s preloads every chunk its scripts import, so none waits on another',
    (file) => {
      const scripts = scriptSrcs(dir, file)
      const preloads = [...parse(dir, file).head.querySelectorAll('link[rel="modulepreload"]')]
      expect(preloads.length).toBeGreaterThan(0)
      expect(preloads.map((link) => link.getAttribute('href')).sort()).toEqual(
        [...staticScripts(dir, file).keys()].filter((path) => !scripts.includes(path)).sort(),
      )
    },
  )

  test.each(pages)('%s preloads the latin fonts its CSS uses, so text does not swap', (file) => {
    const hrefs = [...parse(dir, file).head.querySelectorAll('link[rel="preload"][as="font"]')].map(
      (link) => link.getAttribute('href') ?? '',
    )
    expect(hrefs).toEqual([
      expect.stringMatching(/\/fredoka-latin-wght-normal\.\w+\.woff2$/),
      expect.stringMatching(/\/dm-sans-latin-wght-normal\.\w+\.woff2$/),
    ])
    for (const href of hrefs) expect(builtCss(dir)).toContain(`url(${href})`)
    // Fonts are fetched in CORS mode; a preload without crossorigin isn't reused and downloads twice.
    for (const link of parse(dir, file).head.querySelectorAll('link[as="font"]')) {
      expect(link.hasAttribute('crossorigin')).toBe(true)
      expect(link.getAttribute('type')).toBe('font/woff2')
    }
  })

  test.each(pages)('%s has no inline script or style, so the CSP needs no hashes', (file) => {
    const doc = parse(dir, file)
    expect([...doc.querySelectorAll('script:not([src])')].map((s) => s.outerHTML)).toEqual([])
    expect([...doc.querySelectorAll('style')].map((s) => s.outerHTML)).toEqual([])
    expect([...doc.querySelectorAll('[style]')].map((e) => e.outerHTML)).toEqual([])
  })
})

test('a build under any other NODE_ENV still carries the CSP', () => {
  const head = parse(site.underTestNodeEnv, 'index.html').head
  expect(
    head.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content'),
  ).toBe(cspFor(''))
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
  // Without it the browser asks for /favicon.ico, which 404s.
  expect(doc.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('favicon.svg')
})

test('the home page runs React, with the video studio left out until import()', () => {
  const scripts = staticScripts(site.counted, 'index.html')
  expect(hasReact(scripts)).toBe(true)
  expect([...scripts.keys()].filter((path) => /VideoStudio/.test(path))).toEqual([])
  expect([...scripts.values()].some((code) => /import\(["'`]\.\/VideoStudio/.test(code))).toBe(true)
})

test.each(['faq/index.html', 'privacy/index.html'])(
  '%s loads no React and under 2 kB of JS',
  (file) => {
    const scripts = staticScripts(site.counted, file)
    expect(hasReact(scripts)).toBe(false)
    expect(gzipKb(scripts)).toBeGreaterThan(0)
    expect(gzipKb(scripts)).toBeLessThan(2)
  },
)

const shipped = (file: string) => [...staticScripts(site.counted, file).values()].join('')

// The build inlines the ID into count.ts's call, so it is in the page's code only if the page runs it.
test.each(pages)('%s counts the visit', (file) => {
  expect(shipped(file)).toContain(TEST_UMAMI_ID)
})

test('the privacy page runs the opt-out script', () => {
  expect(shipped('privacy/index.html')).toContain(optOutIds.box)
})

const builtCss = (dir = site.counted) => {
  const assets = join(dir, '_astro')
  return readdirSync(assets)
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(assets, file), 'utf8'))
    .join('')
}

test("the built CSS is lowered for Vite's default browser targets, as before Astro", () => {
  // Safari before 17 needs the prefix; an 'esnext' build drops it.
  expect(builtCss()).toContain('-webkit-hyphens:auto')
})

test('the home page holds a screen of space until the app mounts, so the static footer does not jump', () => {
  expect(parse(site.counted, 'index.html').querySelector('#root')?.childNodes).toHaveLength(0)
  expect(builtCss()).toContain('#root:empty{min-height:100vh}')
})

test('without scripts, the privacy page hides the box and says visits are not counted', () => {
  const noscript = parse(site.counted, 'privacy/index.html').querySelector('noscript')
  expect(noscript?.textContent).toContain('your visits are never counted')
  expect(builtCss()).toContain(
    `@media (scripting:none){#${optOutIds.choice},#${optOutIds.status}{display:none}`,
  )
})
