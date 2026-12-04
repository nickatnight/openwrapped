import { worksWith } from '@/components/guides/ExportGuide'
import { cardText, endAlt, sample } from '@/components/guides/HowTo'
import { sampleNames, sampleSlides, slug } from '@/lib/vendors/samples'
import { year } from '@/lib/year'

export type Hold = { name: string; slides: string[]; pictures: [src: string, alt: string][] }

// The home showcase's data, made at build time and passed to its island as props, so the samples stay lazy there.
export function holds(): Hold[] {
  return worksWith.flatMap(({ name: service, guide }) => {
    const name = sampleNames.find((n) => n === service)
    if (!name) return []
    const slides = [...new Set(sampleSlides(name).map((s) => s.title))]
    const first = slides[0] ?? ''
    const card: [string, string] = [
      sample(name, `${slug(first)}.webp`),
      `The first card of a sample ${name} wrap: ${cardText(name, first)}`,
    ]
    return [
      { name, slides, pictures: guide ? [card, [sample(name, 'end.webp'), endAlt(name)]] : [card] },
    ]
  })
}

export type StageProps = { cards: string[]; label: string }

// The hero's playing wrap: the Netflix sample's cards in order (the files scripts/samples.mjs makes), and one text alternative for them all.
export function stage(): StageProps {
  const name = 'Netflix'
  const titles = ['Hours watched', 'Top shows', 'Late-night sessions', 'Favorite device']
  return {
    cards: [...titles.map((t) => sample(name, `${slug(t)}.webp`)), sample(name, 'end.webp')],
    label: `A sample ${name} wrap, playing its cards: ${titles.map((t) => cardText(name, t)).join('; ')}; and its last card, ${name} ${year}.`,
  }
}
