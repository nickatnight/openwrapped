import { fileURLToPath } from 'node:url'

import react from '@astrojs/react'
import { defineConfig } from 'astro/config'

import { preloadStaticImports } from './src/modulePreload'

export default defineConfig({
  site: 'https://openwrapped.com',
  base: '/',
  integrations: [
    react(),
    {
      name: 'modulepreload',
      hooks: { 'astro:build:done': ({ dir }) => preloadStaticImports(fileURLToPath(dir)) },
    },
  ],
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
