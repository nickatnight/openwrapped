import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './ui/App'

// The header and footer are already in the HTML; React renders only the page's own content.
const root = document.getElementById('root')
if (!root) throw new Error('The page has no #root element.')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
