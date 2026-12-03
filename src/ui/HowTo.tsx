import type { ReactNode } from 'react'

import { year } from '../domain'
import { formatStat, topLabel } from '../format'
import { type SampleName, sampleSlides, slug } from '../vendors/samples'
import { breakAfter } from './breakAfter'
import { DocTitle } from './DocTitle'

const base = import.meta.env.BASE_URL

const sample = (name: SampleName, file: string) => `${base}samples/${slug(name)}/${file}`

export function cardText(name: SampleName, title: string) {
  const slide = sampleSlides(name).find((s) => s.title === title)
  if (!slide) throw new Error(`The ${name} sample has no ${title} card.`)
  return `${title}, ${slide.kind === 'stat' ? formatStat(slide) : topLabel(slide)}`
}

const and = new Intl.ListFormat('en', { type: 'conjunction' })

function endText(name: SampleName) {
  const slides = sampleSlides(name)
  const stat = slides.find((s) => s.kind === 'stat' && typeof s.value === 'number')
  const ranking = slides.find((s) => s.kind === 'ranking')
  const tops = ranking?.items.slice(0, 3).map((i) => i.label) ?? []
  return [
    `${name} ${year}`,
    stat && cardText(name, stat.title),
    ranking && `${ranking.title} ${and.format(tops)}`,
  ]
    .filter(Boolean)
    .join('; ')
}

export function WrapButton() {
  return (
    <a className="button primary" href={base}>
      Make your wrap
    </a>
  )
}

export function Clip({ name }: { name: SampleName }) {
  return (
    <span className="clip" aria-hidden="true">
      <video
        autoPlay
        muted
        loop
        playsInline
        poster={sample(name, 'clip.webp')}
        width={480}
        height={270}
      >
        <source
          media="(prefers-reduced-motion: no-preference)"
          src={sample(name, 'clip.mp4')}
          type="video/mp4"
        />
      </video>
    </span>
  )
}

export function ClipOnDemand({ name }: { name: SampleName }) {
  return (
    <video
      className="frame"
      controls
      muted
      playsInline
      preload="none"
      poster={sample(name, 'clip.webp')}
      width={480}
      height={270}
      aria-label={`A sample ${name} wrap's video`}
    >
      <source src={sample(name, 'clip.mp4')} type="video/mp4" />
    </video>
  )
}

export function SampleCard({ name, file, alt }: { name: SampleName; file: string; alt: string }) {
  return (
    <img
      src={sample(name, `${file}.webp`)}
      alt={alt}
      width={432}
      height={768}
      loading="lazy"
      decoding="async"
    />
  )
}

export function EndFrame({ name }: { name: SampleName }) {
  return (
    <SampleCard
      name={name}
      file="end"
      alt={`The last card of a sample ${name} wrap: ${endText(name)}`}
    />
  )
}

export function GuideHero({
  name,
  title,
  lede,
}: {
  name: SampleName
  title: [string, string]
  lede: string
}) {
  return (
    <div className="doc-hero">
      <DocTitle lines={title} slot={<Clip name={name} />} />
      <p className="lede">{lede}</p>
      <WrapButton />
    </div>
  )
}

export function Section({
  heading,
  children,
  proof,
  shape,
}: {
  heading: string
  children: ReactNode
  proof?: ReactNode
  shape?:
    | 'statement'
    | 'columns'
    | 'close'
    | 'split'
    | 'aside'
    | 'aside mirror'
    | 'numbered'
    | 'spread'
}) {
  return (
    <section className={shape ? `qa ${shape}` : 'qa'}>
      <h2>{heading}</h2>
      <div>{children}</div>
      {proof}
    </section>
  )
}

export function MakeYourWrap({ name, children }: { name: SampleName; children: ReactNode }) {
  return (
    <Section heading="Make your wrap" shape="close" proof={<EndFrame name={name} />}>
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

export type Card = { title: string; columns: string[] }

export function ExportProof({
  name,
  file,
  columns,
  hiddenColumns,
  rows,
  cards,
  alsoRead = [],
}: {
  name: SampleName
  file: string
  columns: string[]
  hiddenColumns?: number
  rows: string[][]
  cards: [Card, Card, Card, Card]
  alsoRead?: string[]
}) {
  const classOf = (column: string) => {
    const lit = cards.flatMap((c, i) => (c.columns.includes(column) ? [`c${i + 1}`] : []))
    return lit.length || alsoRead.includes(column) ? ['read', ...lit].join(' ') : undefined
  }
  return (
    <figure className="proof export">
      <div data-ui className="sheet">
        <p className="sheet-name">{file}</p>
        <div className="sheet-rows">
          <table>
            <caption className="visually-hidden">
              {file}, from sample data: the columns, and the first rows where they fit. The columns
              the wrap reads are lit.
            </caption>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" className={classOf(c)}>
                    {breakAfter(c, '_')}
                  </th>
                ))}
                {hiddenColumns ? (
                  <th scope="col" className="more">
                    and {hiddenColumns} more columns
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.join()}>
                  {row.map((value, i) => (
                    <td key={columns[i]} className={classOf(columns[i] ?? '')}>
                      {value}
                    </td>
                  ))}
                  {hiddenColumns ? <td className="more" /> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <fieldset className="picker">
        <legend>Pick a card to light the columns it reads</legend>
        {cards.map(({ title, columns }, i) => (
          <label key={title}>
            <input
              type="radio"
              name={`${slug(name)}-card`}
              className="visually-hidden"
              defaultChecked={i === 0}
            />
            <SampleCard name={name} file={slug(title)} alt={cardText(name, title)} />
            <span>
              from <span className="columns">{columns.join(', ')}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </figure>
  )
}
