import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'

import { type HandleSource, handleSources, type Lookup } from '@/lib/vendors/handles'

import { SteadyWidthLabels } from './SteadyWidthLabels'

const seconds = (n: number) => `${n} second${n === 1 ? '' : 's'}`

export function HandleForm({
  busy,
  lookupError,
  retryIn,
  retryFrom,
  pages,
  onLookup,
  onEdit,
}: {
  busy: boolean
  lookupError: string
  retryIn?: number
  retryFrom: number
  pages: number
  onLookup: (source: HandleSource, lookup: Lookup) => void
  onEdit: () => void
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
  const field = useRef<HTMLInputElement>(null)

  function lookUp(s: HandleSource, raw: string) {
    const lookup = s.parse(raw)
    if (!lookup) return setShown(raw.trim() ? 'malformed' : 'empty')
    setShown('lookup')
    onLookup(s, lookup)
  }

  const openLink = useEffectEvent(() => {
    const query = new URLSearchParams(location.search)
    const linked = handleSources.find((s) => query.get(s.queryParam)?.trim())
    if (!linked) return
    const raw = query.get(linked.queryParam) ?? ''
    setSource(linked)
    if (field.current) field.current.value = raw
    lookUp(linked, raw)
  })
  useEffect(() => openLink(), [])
  return (
    <form
      className="handle"
      aria-busy={busy || undefined}
      onSubmit={(e) => {
        e.preventDefault()
        if (busy) return
        lookUp(source, String(new FormData(e.currentTarget).get('handle') ?? ''))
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
                  onEdit()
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
            ref={field}
            id={`${id}-input`}
            name="handle"
            placeholder={source.placeholder}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={(shown && shown !== 'lookup') || undefined}
            aria-describedby={message ? `${id}-error` : undefined}
            onChange={() => {
              if (busy) return
              setShown(undefined)
              onEdit()
            }}
          />
          {/* aria-disabled, not disabled, so the button keeps focus while the lookup runs. */}
          <button
            type="submit"
            className="button primary handle-button"
            aria-disabled={busy || undefined}
          >
            <SteadyWidthLabels busy={busy} idle="Look up" pending="Looking…" />
          </button>
        </div>
      </fieldset>
      <div className="handle-message-slot">
        {message && (
          <p id={`${id}-error`} ref={messageLine} className="handle-error">
            {/* The alert holds the wait as it starts, so screen readers hear it once and not every second after. */}
            <span role="alert">
              {message}
              {retryIn !== undefined && (
                <span className="visually-hidden">{` Trying again by itself in ${seconds(retryFrom)}.`}</span>
              )}
            </span>
            {retryIn !== undefined && (
              <span aria-hidden="true">{` Trying again in ${seconds(retryIn)}.`}</span>
            )}
          </p>
        )}
        <p className="handle-progress">
          {/* The count sits outside the live region, so screen readers hear the start and not each page. */}
          <span role="status">{busy ? `Looking up your ${source.name} activity.` : ''}</span>
          {busy && pages > 0 && ` ${pages} page${pages === 1 ? '' : 's'} of results read so far.`}
        </p>
      </div>
    </form>
  )
}
