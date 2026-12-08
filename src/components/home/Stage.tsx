import { PauseLoops } from '@/components/ui/Loop'

import type { StageProps } from './holds'

const base = import.meta.env.BASE_URL

const fan = ['lyft/time-in-a-lyft.webp', 'doordash/end.webp']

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
        {/* The first card is the LCP until the cycle moves on; the rest show seconds later, so they yield to it. */}
        {cards.map((src, i) => (
          <img
            key={src}
            src={src}
            alt=""
            width={432}
            height={768}
            decoding="async"
            fetchPriority={i ? 'low' : 'high'}
          />
        ))}
      </div>
      <figcaption>
        <span>A sample Netflix wrap</span>
        <PauseLoops what="wrap" />
      </figcaption>
    </figure>
  )
}
