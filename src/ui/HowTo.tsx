import type { ReactNode } from 'react'

const base = import.meta.env.BASE_URL

export function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="qa">
      <h2>{heading}</h2>
      <div>{children}</div>
    </div>
  )
}

export function MakeYourWrap({ source, help }: { source: string; help: string }) {
  return (
    <Section heading="Make your wrap">
      <p>
        When you have the file, drop it on the <a href={base}>home page</a>. The{' '}
        <a href={`${base}privacy/`}>privacy page</a> says what the site does with your data. If{' '}
        {source} moves its menus, follow <a href={help}>{source}'s own instructions</a>.
      </p>
    </Section>
  )
}
