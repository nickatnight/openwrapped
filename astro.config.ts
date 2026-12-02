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
  },
})
