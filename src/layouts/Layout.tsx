import type { ReactNode } from 'react'

import { analyticsOn } from '@/lib/analytics'
import { notAffiliatedWith } from '@/lib/vendors/names'

const base = import.meta.env.BASE_URL

export type Page = 'home' | 'faq' | 'privacy' | 'how-to'

export function Layout({ page, children }: { page: Page; children: ReactNode }) {
  const link = (to: Exclude<Page, 'home'>, label: string) => (
    <a href={`${base}${to}/`} aria-current={page === to ? 'page' : undefined}>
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
          {/* Same reason: on the home page a path (./#export) reloads it when the URL has a query or index.html. */}
          <a href={page === 'home' ? '#export' : `${base}#export`}>Get your data</a>
          {link('faq', 'FAQ')}
          {link('privacy', 'Privacy')}
        </nav>
        <div className="fork-me">
          <a href="https://github.com/nickatnight/openwrapped">
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.06-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            Fork me on GitHub
          </a>
        </div>
      </header>
      {children}
      <footer className={page === 'home' ? 'site-footer home' : 'site-footer'}>
        <div>
          <p>
            Your files are read in this browser tab and never leave your device.{' '}
            {analyticsOn()
              ? 'No accounts, no cookies, only page and action counts.'
              : 'No accounts, no cookies, no tracking.'}
          </p>
          <p>
            Not affiliated with {notAffiliatedWith}. Wrapped® is a registered trademark of Spotify
            AB.
          </p>
          <p>Open source under the MIT license.</p>
          <p className="footer-mark">OpenWrapped</p>
          <div className="footer-row">
            <nav aria-label="Footer" className="footer-links">
              {link('faq', 'FAQ')}
              {link('privacy', 'Privacy')}
            </nav>
            <p className="copyright">© 2026 OpenWrapped</p>
          </div>
        </div>
      </footer>
    </>
  )
}
