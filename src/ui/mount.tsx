import '@fontsource/dm-mono/latin-500.css'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource-variable/fredoka/wght.css'
import '../index.css'

import { type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { count } from '../analytics'
import { Layout, type Page } from './Layout'

export function mount(page: Page, content: ReactNode) {
  count(import.meta.env.VITE_UMAMI_WEBSITE_ID)
  const root = document.getElementById('root')
  if (!root) throw new Error('The page has no #root element.')
  createRoot(root).render(
    <StrictMode>
      <Layout page={page}>{content}</Layout>
    </StrictMode>,
  )
}
