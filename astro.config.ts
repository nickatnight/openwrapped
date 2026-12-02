import { fileURLToPath } from 'node:url'

import react from '@astrojs/react'
import { defineConfig } from 'astro/config'
import { loadEnv } from 'vite'

import { cspFor } from './src/csp'
import { preloadStaticImports } from './src/modulePreload'

let base = '/'

// No calls home from any astro command: telemetry and the npm update check.
process.env.ASTRO_TELEMETRY_DISABLED ??= '1'
process.env.ASTRO_DISABLE_UPDATE_CHECK ??= 'true'

export default defineConfig({
  site: 'https://openwrapped.com',
  base: '/',
  // Its Astro panel fetches from astro.build, and it injects inline scripts.
  devToolbar: { enabled: false },
  integrations: [
    react(),
    {
      name: 'modulepreload',
      hooks: {
        // `astro build --base` overrides the config, so read the resolved one.
        'astro:config:done': ({ config }) => {
          base = config.base
        },
        'astro:build:done': ({ dir }) => preloadStaticImports(fileURLToPath(dir), base),
      },
    },
  ],
  // Astro adds script-src and style-src with hashes of its own inline code, in builds only.
  security: {
    csp: {
      directives: [...cspFor(loadEnv('production', process.cwd(), 'VITE_').VITE_UMAMI_WEBSITE_ID)],
    },
  },
  build: { inlineStylesheets: 'never' },
  vite: {
    envPrefix: 'VITE_',
    // Astro inlines small import-free scripts, which the CSP (script-src 'self') would block.
    build: { assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined) },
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
