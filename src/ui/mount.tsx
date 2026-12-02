import { type ReactNode, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// The header and footer are already in the HTML; React renders only the page's own content.
export function mount(content: ReactNode) {
  const root = document.getElementById('root')
  if (!root) throw new Error('The page has no #root element.')
  createRoot(root).render(<StrictMode>{content}</StrictMode>)
}
