import { fileURLToPath } from 'node:url'

import react from '@astrojs/react'
import type { AstroIntegration } from 'astro'
import { defineConfig } from 'astro/config'
import { loadEnv } from 'vite'

import { cspFor } from './src/lib/csp'
import { preloadStaticImports } from './src/lib/modulePreload'

process.env.ASTRO_TELEMETRY_DISABLED ??= '1'
process.env.ASTRO_DISABLE_UPDATE_CHECK ??= 'true'

const neverInlineScripts = (file: string) => (file.endsWith('.js') ? false : undefined)

function modulePreload(): AstroIntegration {
  let base = '/'
  return {
    name: 'modulepreload',
    hooks: {
      'astro:config:done': ({ config }) => {
        base = config.base
      },
      'astro:build:done': ({ dir }) => preloadStaticImports(fileURLToPath(dir), base),
    },
  }
}

export default defineConfig({
  site: 'https://openwrapped.com',
  base: '/',
  // Its Astro panel fetches from astro.build, and it injects inline scripts.
  devToolbar: { enabled: false },
  integrations: [react(), modulePreload()],
  // Astro adds script-src and style-src with hashes of its own inline code, in builds only.
  security: {
    csp: {
      directives: [...cspFor(loadEnv('production', process.cwd(), 'VITE_').VITE_UMAMI_WEBSITE_ID)],
    },
  },
  build: { inlineStylesheets: 'never' },
  vite: {
    envPrefix: 'VITE_',
    build: { assetsInlineLimit: neverInlineScripts },
    plugins: [
      {
        // Astro builds for 'esnext'; keep Vite's default so JS and CSS (extracted in the server
        // build) still get lowered and prefixed for the browsers the site supported before Astro.
        name: 'browser-target',
        configEnvironment: () => ({ build: { target: 'baseline-widely-available' } }),
      },
    ],
  },
})
