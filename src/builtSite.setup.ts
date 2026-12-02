import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { TestProject } from 'vitest/node'

export const TEST_UMAMI_ID = '00000000-0000-4000-8000-000000000000'

declare module 'vitest' {
  export interface ProvidedContext {
    builtSite: { counted: string; uncounted: string }
  }
}

// Tests over the built pages need a real `astro build`: inlining, bundling and the CSP meta only
// happen there. Two builds, with and without an Umami ID, into a temp dir removed after the run.
export default function setup(project: TestProject) {
  const root = mkdtempSync(join(tmpdir(), 'openwrapped-site-'))
  const build = (name: string, umamiId: string) => {
    const outDir = join(root, name)
    execFileSync('pnpm', ['exec', 'astro', 'build', '--outDir', outDir], {
      // Vitest sets NODE_ENV=test, which would make the build skip its production-only CSP.
      env: {
        ...process.env,
        NODE_ENV: 'production',
        VITE_UMAMI_WEBSITE_ID: umamiId,
        ASTRO_TELEMETRY_DISABLED: '1',
      },
      stdio: 'pipe',
    })
    return outDir
  }
  project.provide('builtSite', {
    counted: build('counted', TEST_UMAMI_ID),
    uncounted: build('uncounted', ''),
  })
  return () => rmSync(root, { recursive: true, force: true })
}
