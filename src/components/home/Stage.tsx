import { PauseLoops } from '@/components/ui/Loop'

import type { StageProps } from './holds'

const base = import.meta.env.BASE_URL

// Two cards of other services fan out behind the phone on wide screens.
const fan = ['uber/miles-traveled.webp', 'doordash/end.webp']

export function Stage({ cards, label }: StageProps) {
  return (
    <figure className="stage">
      {fan.map((file) => (
        <img
          key={file}
          className="fan"
          src={`${base}samples/${file}`}
          alt=""
          width={432}
          height={768}
          loading="lazy"
          decoding="async"
        />
      ))}
      <div className="phone" role="img" aria-label={label} data-cycles>
        {cards.map((src) => (
          <img key={src} src={src} alt="" width={432} height={768} decoding="async" />
        ))}
      </div>
      <figcaption>
        <span>Playing: a sample Netflix wrap</span>
        <PauseLoops what="wrap" />
      </figcaption>
    </figure>
  )
}
