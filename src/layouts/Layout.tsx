import type { ReactNode } from 'react'

import { notAffiliatedWith } from '@/lib/vendors/names'

const base = import.meta.env.BASE_URL

export type Page = 'home' | 'faq' | 'privacy' | 'how-to'

export function Layout({ page, children }: { page: Page; children: ReactNode }) {
  // On the home page a path, even ./, reloads it and drops any wraps already made: link only to fragments there.
  const onHome = (fragment: `#${string}`) => (page === 'home' ? fragment : `${base}${fragment}`)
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
        {page === 'home' ? (
          <span className="wordmark">{wordmark}</span>
        ) : (
          <a className="wordmark" href={base}>
            {wordmark}
          </a>
        )}
        <nav aria-label="Site">
          <a href={onHome('#export')}>Get your data</a>
          {link('faq', 'FAQ')}
          {link('privacy', 'Privacy')}
        </nav>
      </header>
      {children}
      <footer className={page === 'home' ? 'site-footer home' : 'site-footer'}>
        <div className="footer-bar">
          <p className="footer-mark">OpenWrapped</p>
          <nav aria-label="Footer">
            <a href={onHome('#export')}>Get your data</a>
            {link('faq', 'FAQ')}
            {link('privacy', 'Privacy')}
            <a href="https://github.com/nickatnight/openwrapped">GitHub</a>
          </nav>
        </div>
        <p className="legal">
          Not affiliated with {notAffiliatedWith}. Wrapped® is a registered trademark of Spotify AB.
        </p>
      </footer>
    </>
  )
}
