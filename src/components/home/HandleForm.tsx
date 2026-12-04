import { useEffect, useId, useRef, useState } from 'react'

import { handleSources, type Lookup } from '@/lib/vendors/handles'

function SteadyWidthLabels({ busy }: { busy: boolean }) {
  return (
    <>
      <span aria-hidden={busy || undefined}>Look up</span>
      <span aria-hidden={!busy || undefined}>Looking…</span>
    </>
  )
}

export function HandleForm({
  busy,
  lookupError,
  onLookup,
}: {
  busy: boolean
  lookupError: string
  onLookup: (source: string, lookup: Lookup) => void
}) {
  const [source, setSource] = useState(handleSources[0])
  const [shown, setShown] = useState<'empty' | 'malformed' | 'lookup'>()
  const problems = { empty: `Type your ${source.label}.`, malformed: source.malformed }
  const message = shown === 'lookup' ? lookupError : shown && problems[shown]
  const id = useId()
  const messageLine = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (message) messageLine.current?.scrollIntoView({ block: 'nearest' })
  }, [message])
  return (
    <form
      className="handle"
      aria-busy={busy || undefined}
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        const raw = String(new FormData(e.currentTarget).get('handle') ?? '')
        const lookup = source.parse(raw)
        if (!lookup) return setShown(raw.trim() ? 'malformed' : 'empty')
        setShown('lookup')
        onLookup(source.name, lookup)
      }}
    >
      <fieldset>
        <legend>Or try it with your handle</legend>
        <div className="handle-sources">
          {handleSources.map((s) => (
            <label key={s.name}>
              {/* aria-disabled, not disabled, so the picked source keeps focus while a lookup runs. */}
              <input
                type="radio"
                name="source"
                value={s.name}
                className="visually-hidden"
                checked={s === source}
                aria-disabled={busy || undefined}
                onChange={() => {
                  if (busy) return
                  setSource(s)
                  setShown(undefined)
                }}
              />
              {s.name}
            </label>
          ))}
        </div>
        <div className="handle-row">
          <label htmlFor={`${id}-input`} className="visually-hidden">
            {source.label}
          </label>
          <input
            id={`${id}-input`}
            name="handle"
            placeholder={source.placeholder}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={(shown && shown !== 'lookup') || undefined}
            aria-describedby={message ? `${id}-error` : undefined}
            onChange={() => {
              if (!busy) setShown(undefined)
            }}
          />
          {/* aria-disabled, not disabled, so the button keeps focus while the lookup runs. */}
          <button
            type="submit"
            className="button primary handle-button"
            aria-disabled={busy || undefined}
          >
            <SteadyWidthLabels busy={busy} />
          </button>
        </div>
      </fieldset>
      <div className="handle-message-slot">
        {message && (
          <p id={`${id}-error`} ref={messageLine} role="alert" className="handle-error">
            {message}
          </p>
        )}
      </div>
      <p role="status" className="visually-hidden">
        {busy ? `Looking up your ${source.name} activity…` : ''}
      </p>
    </form>
  )
}
