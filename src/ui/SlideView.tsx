import type { ReactNode } from 'react'

import type { ByKind, Slide } from '../domain'
import { formatStat, rankingLines, topLabel } from '../format'

type SlideViews = { [K in Slide['kind']]: (slide: ByKind<Slide>[K]) => ReactNode }

const slideViews: SlideViews = {
  stat: (s) => {
    const value = formatStat(s)
    // Short figures ("2", "412", "1,234") get the big size; longer ones ("$1,195.70", "Apple TV") would not fit a card.
    return (
      <>
        <p className="value" data-short={value.length <= 5 || undefined}>
          {value}
        </p>
        {s.detail && <p className="detail">{s.detail}</p>}
      </>
    )
  },
  ranking: (s) => (
    <>
      <p className="value">{topLabel(s)}</p>
      <p className="detail">{rankingLines(s).join('\n')}</p>
    </>
  ),
}

const body = <K extends Slide['kind']>(kind: K, slide: ByKind<Slide>[K]) => slideViews[kind](slide)

export function SlideView({ slide }: { slide: Slide }) {
  return (
    <article className="slide">
      <h3>{slide.title}</h3>
      {body(slide.kind, slide)}
    </article>
  )
}
