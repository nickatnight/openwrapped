import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, test } from 'vitest'

import { preloadStaticImports } from './modulePreload'

test('a site served from a sub-path gets preloads at its served paths', () => {
  const dist = mkdtempSync(join(tmpdir(), 'modulepreload-'))
  try {
    mkdirSync(join(dist, '_astro'))
    writeFileSync(join(dist, '_astro/a.js'), 'import"./b.js";import("./lazy.js")')
    writeFileSync(join(dist, '_astro/b.js'), '')
    writeFileSync(
      join(dist, 'index.html'),
      '<html><head></head><body><script type="module" src="/sub/_astro/a.js"></script></body></html>',
    )
    preloadStaticImports(dist, '/sub/')
    expect(readFileSync(join(dist, 'index.html'), 'utf8')).toContain(
      '<head><link rel="modulepreload" href="/sub/_astro/b.js"></head>',
    )
  } finally {
    rmSync(dist, { recursive: true, force: true })
  }
})
