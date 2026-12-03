import { Fragment, type ReactNode } from 'react'

import { year } from '../domain'
import { formatStat, topLabel } from '../format'
import { type SampleName, sampleSlides } from '../vendors/samples'
import { DocTitle } from './DocTitle'

const base = import.meta.env.BASE_URL

/** Where scripts/samples.mjs puts a sample's frames and clip. */
export const sampleDir = (name: SampleName) => name.toLowerCase().replace(/\s+/g, '-')
const sample = (name: SampleName, file: string) => `${base}samples/${sampleDir(name)}/${file}`
const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** What one of a sample's cards shows, in words, for its alt text. */
export function cardText(name: SampleName, title: string) {
  const slide = sampleSlides(name).find((s) => s.title === title)
  if (!slide) throw new Error(`The ${name} sample has no ${title} card.`)
  return `${title}, ${slide.kind === 'stat' ? formatStat(slide) : topLabel(slide)}`
}

const and = new Intl.ListFormat('en', { type: 'conjunction' })

/** What a sample's last frame shows, in words: its first number and its first ranking's top three. */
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

/** `text` with a line-break opportunity after each `separator`, so a long name never breaks inside a word. */
export function breakAfter(text: string, separator: string) {
  let at = 0
  return text.split(separator).map((part) => {
    const start = at
    at += part.length + separator.length
    return (
      <Fragment key={start}>
        {start > 0 && (
          <>
            {separator}
            <wbr />
          </>
        )}
        {part}
      </Fragment>
    )
  })
}

export function WrapButton() {
  return (
    <a className="button primary" href={base}>
      Make your wrap
    </a>
  )
}

/** The sample wrap playing, muted and looped; with reduced motion no source matches, so only the poster shows. */
export function Clip({ name }: { name: SampleName }) {
  return (
    // A video without controls takes no focus; the wrapper only hides it from screen readers.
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

/** A 432x768 frame of a sample wrap: one of its cards, or its last frame. */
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

/** The sample wrap's last frame, the proof a guide closes on. */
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
  /** The picture or fragment that proves the section, beside or under its text. */
  proof?: ReactNode
  /** How the section is composed, when not as a heading beside its text. */
  shape?: 'statement' | 'columns' | 'close' | 'split' | 'aside'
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

/**
 * The export as a table, with the columns the wrap reads lit, and a picker of the cards they become:
 * picking a card lights its own columns (CSS only, so it works with scripts off).
 */
export function ExportProof({
  name,
  file,
  columns,
  more,
  rows,
  cards,
  alsoRead = [],
}: {
  name: SampleName
  file: string
  columns: string[]
  /** How many columns the crop leaves out, after the last one shown. */
  more?: number
  rows: string[][]
  cards: [Card, Card, Card, Card]
  /** Columns the wrap reads that no card is named for, like a filter. */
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
              The first rows of a sample {file}. The columns the wrap reads are lit.
            </caption>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c} scope="col" className={classOf(c)}>
                    {breakAfter(c, '_')}
                  </th>
                ))}
                {more && (
                  <th scope="col" className="more">
                    and {more} more columns
                  </th>
                )}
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
                  {more && <td className="more" />}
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
              name={`${sampleDir(name)}-card`}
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
