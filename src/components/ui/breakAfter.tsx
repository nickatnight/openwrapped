import { Fragment } from 'react'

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
