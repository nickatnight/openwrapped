import type { Slide } from '../domain'
import { SlideView } from './SlideView'

// The middle slide is the front card; the back cards only show a slice, so they carry a title and a short number.
const sample: Slide[] = [
  { kind: 'stat', title: 'Rides taken', value: 86 },
  {
    kind: 'ranking',
    title: 'Top restaurants',
    items: [
      { label: 'Pho Ha', count: 14 },
      { label: 'Taqueria Sol', count: 9 },
      { label: 'Golden Wok', count: 6 },
    ],
    unit: 'orders',
  },
  { kind: 'stat', title: 'Late-night sessions', value: 23 },
]

export function SampleStack() {
  return (
    <figure className="sample">
      <div className="fan" aria-hidden="true">
        {sample.map((s) => (
          <SlideView key={s.title} slide={s} />
        ))}
      </div>
      <figcaption>Example slides. Yours come from your own data.</figcaption>
    </figure>
  )
}
