/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

import { cspFor } from './src/csp'

// The CSP is build-only because dev HMR needs a websocket.
export default defineConfig(({ mode }) => {
  const csp = cspFor(loadEnv(mode, '.', 'VITE_').VITE_UMAMI_WEBSITE_ID)
  return {
    base: './',
    build: { rolldownOptions: { input: ['index.html', 'faq.html', 'privacy.html'] } },
    plugins: [
      react(),
      {
        name: 'csp',
        apply: 'build',
        transformIndexHtml: () => [
          {
            tag: 'meta',
            attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
            injectTo: 'head-prepend',
          },
        ],
      },
    ],
    test: {
      // Fixtures are UTC timestamps read on the viewer's local calendar, so every runner (CLI, IDE) pins the zone.
      env: { TZ: 'UTC' },
      coverage: { provider: 'v8', reporter: ['text', 'lcov'], include: ['src/**'] },
    },
  }
})
