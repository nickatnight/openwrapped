import { Fragment, type ReactNode } from 'react'

export function DocTitle({
  lines,
  slot,
}: {
  lines: [string] | [string, string]
  slot?: ReactNode
}) {
  return (
    <h1 className="lines">
      {lines.map((line, i) => (
        <Fragment key={line}>
          {i > 0 && ' '}
          <span className="line">
            <span>
              {i === lines.length - 1 && slot}
              {line}
            </span>
          </span>
        </Fragment>
      ))}
    </h1>
  )
}
