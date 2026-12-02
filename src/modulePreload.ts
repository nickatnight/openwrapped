// Build-time only: runs from astro.config.ts in Node, never in the browser.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'

// `import("./a.js")` has a `(` before the quote, so dynamic imports never match.
const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*["'`](\.{1,2}\/[^"'`]+)["'`]/g
const SCRIPT_SRC = /<script type="module" src="([^"]+)"/g
// An island's loader imports its component and renderer only once it runs, so preload them too.
const ISLAND_URL = /\s(?:component|renderer)-url="([^"]+)"/g

/** The built code of each script and everything it imports statically, keyed by served path. */
export function staticImports(dist: string, scripts: string[], base = '/') {
  const seen = new Map<string, string>()
  const visit = (path: string) => {
    if (seen.has(path)) return
    const code = readFileSync(join(dist, posix.relative(base, path)), 'utf8')
    seen.set(path, code)
    for (const [, spec] of code.matchAll(STATIC_IMPORT))
      visit(posix.join(posix.dirname(path), spec ?? ''))
  }
  for (const src of scripts) visit(src)
  return seen
}

/**
 * Astro emits no modulepreload, so a page's chunks would load one after another. This adds a
 * preload to each built page's <head> for every chunk its scripts import, as Vite's HTML build did.
 */
export function preloadStaticImports(dist: string, base: string) {
  for (const file of readdirSync(dist, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.html')) continue
    const page = join(dist, file)
    const html = readFileSync(page, 'utf8')
    const scripts = [...html.matchAll(SCRIPT_SRC)].map(([, src]) => src ?? '')
    const islands = [...html.matchAll(ISLAND_URL)].map(([, url]) => url ?? '')
    const links = [...staticImports(dist, [...scripts, ...islands], base).keys()]
      .filter((path) => !scripts.includes(path))
      .map((path) => `<link rel="modulepreload" href="${path}">`)
    if (links.length > 0) writeFileSync(page, html.replace('</head>', `${links.join('')}</head>`))
  }
}
