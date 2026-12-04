import type { ReactNode } from 'react'

import { formatStat, rankingLines, topLabel } from '@/lib/format'
import type { ByKind, Slide } from '@/types/domain'

type SlideViews = { [K in Slide['kind']]: (slide: ByKind<Slide>[K]) => ReactNode }

const slideViews: SlideViews = {
  stat: (s) => (
    <>
      <p className="value">{formatStat(s)}</p>
      {s.detail && <p className="detail">{s.detail}</p>}
    </>
  ),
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
