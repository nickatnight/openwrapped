import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { TestProject } from 'vitest/node'

export const TEST_UMAMI_ID = '00000000-0000-4000-8000-000000000000'

declare module 'vitest' {
  export interface ProvidedContext {
    builtSite: { counted: string; uncounted: string; underTestNodeEnv: string }
  }
}

export default function setup(project: TestProject) {
  const root = mkdtempSync(join(tmpdir(), 'openwrapped-site-'))
  // Build as CI does, with NODE_ENV unset, rather than under Vitest's NODE_ENV=test.
  const { NODE_ENV: _, ...ciEnv } = process.env
  const build = (name: string, env: Record<string, string>) => {
    const outDir = join(root, name)
    execFileSync('pnpm', ['exec', 'astro', 'build', '--outDir', outDir], {
      env: { ...ciEnv, ...env },
      stdio: 'pipe',
    })
    return outDir
  }
  try {
    project.provide('builtSite', {
      counted: build('counted', { VITE_UMAMI_WEBSITE_ID: TEST_UMAMI_ID }),
      uncounted: build('uncounted', { VITE_UMAMI_WEBSITE_ID: '' }),
      underTestNodeEnv: build('test-node-env', { VITE_UMAMI_WEBSITE_ID: '', NODE_ENV: 'test' }),
    })
  } catch (error) {
    rmSync(root, { recursive: true, force: true })
    throw error
  }
  return () => rmSync(root, { recursive: true, force: true })
}
