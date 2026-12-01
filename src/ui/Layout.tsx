import type { ReactNode } from 'react'

import { analyticsOn } from '../analytics'
import { vendorNames } from '../vendors/names'

const base = import.meta.env.BASE_URL

export type Page = 'home' | 'faq' | 'privacy'

export function Layout({ page, children }: { page: Page; children: ReactNode }) {
  const link = (to: Exclude<Page, 'home'>, label: string) => (
    <a href={`${base}${to}.html`} aria-current={page === to ? 'page' : undefined}>
      {label}
    </a>
  )
  const wordmark = (
    <>
      <img src={`${base}favicon.svg`} alt="" width="32" height="32" />
      OpenWrapped
    </>
  )
  return (
    <>
      <header className="site-header">
        {/* On the home page a link would reload it and drop any wraps already made. */}
        {page === 'home' ? (
          <span className="wordmark">{wordmark}</span>
        ) : (
          <a className="wordmark" href={base}>
            {wordmark}
          </a>
        )}
        <nav aria-label="Site">
          {/* Same reason: on the home page a path (./#how) reloads it when the URL has a query or index.html. */}
          <a href={page === 'home' ? '#how' : `${base}#how`}>Get your data</a>
          {link('faq', 'FAQ')}
          {link('privacy', 'Privacy')}
        </nav>
      </header>
      {children}
      <footer className="site-footer">
        <div>
          <p className="footer-mark">OpenWrapped</p>
          <p>
            Your files are read in this browser tab and never leave your device.{' '}
            {analyticsOn()
              ? 'No accounts, no cookies, page counts only.'
              : 'No accounts, no cookies, no tracking.'}
          </p>
          <p>
            Not affiliated with{' '}
            {new Intl.ListFormat('en', { type: 'disjunction' }).format(vendorNames)}.
          </p>
          <p>Open source under the MIT license.</p>
          <nav aria-label="Footer" className="footer-links">
            {link('faq', 'FAQ')}
            {link('privacy', 'Privacy')}
          </nav>
          <p className="copyright">© 2026 OpenWrapped</p>
        </div>
      </footer>
    </>
  )
}
