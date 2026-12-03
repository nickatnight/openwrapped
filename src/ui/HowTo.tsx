import type { ReactNode } from 'react'

import { DocTitle } from './DocTitle'

const base = import.meta.env.BASE_URL

export function WrapButton() {
  return (
    <a className="button primary" href={base}>
      Make your wrap
    </a>
  )
}

export function GuideHero({
  title,
  lede,
  card,
  alt,
}: {
  title: [string, string]
  lede: string
  card: string
  alt: string
}) {
  return (
    <div className="guide-hero">
      <DocTitle lines={title} />
      <p className="lede">{lede}</p>
      <WrapButton />
      <img
        src={`${base}samples/${card}.webp`}
        alt={`Example card: ${alt}`}
        width={432}
        height={768}
        decoding="async"
      />
    </div>
  )
}

export function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="qa">
      <h2>{heading}</h2>
      <div>{children}</div>
    </div>
  )
}

export function MakeYourWrap({ children }: { children: ReactNode }) {
  return (
    <Section heading="Make your wrap">
      <p>
        When you have the file, drop it on the home page. The{' '}
        <a href={`${base}privacy/`}>privacy page</a> says what the site does with your data.{' '}
        {children}
      </p>
      <p>
        <WrapButton />
      </p>
    </Section>
  )
}
