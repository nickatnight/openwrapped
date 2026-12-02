import react from '@astrojs/react'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://openwrapped.com',
  base: '/',
  integrations: [react()],
  // The CSP allows no inline style or script, so nothing gets inlined into the HTML.
  build: { inlineStylesheets: 'never' },
  vite: {
    envPrefix: 'VITE_',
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
