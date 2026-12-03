import { vendors } from '../vendors'
import { handleSources } from '../vendors/handles'
import { sampleNames, sampleSlides, slug } from '../vendors/samples'
import { cardText, endAlt, sample } from './HowTo'

export type Hold = { name: string; slides: string[]; pictures: [src: string, alt: string][] }

// The home showcase's data, made at build time and passed to its island as props, so the samples stay lazy there.
export function holds(): Hold[] {
  const guided = [...vendors, ...handleSources.filter((s) => s.guide)].map((s) => s.name)
  const order = [...guided, ...handleSources.filter((s) => !s.guide).map((s) => s.name)]
  return [...sampleNames]
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((name) => {
      const slides = [...new Set(sampleSlides(name).map((s) => s.title))]
      const first = slides[0] ?? ''
      const card: [string, string] = [
        sample(name, `${slug(first)}.webp`),
        `The first card of a sample ${name} wrap: ${cardText(name, first)}`,
      ]
      return {
        name,
        slides,
        pictures: guided.includes(name) ? [card, [sample(name, 'end.webp'), endAlt(name)]] : [card],
      }
    })
}
