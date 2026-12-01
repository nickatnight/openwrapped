import { useEffect, useId, useRef, useState } from 'react'

import { type Handle, parseHandle } from '../vendors/github'

const problems = {
  empty: 'Type your GitHub handle.',
  malformed:
    "A GitHub handle is up to 39 letters, digits and single hyphens, and doesn't start or end with a hyphen.",
}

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
  onHandle,
}: {
  busy: boolean
  lookupError: string
  onHandle: (handle: Handle) => void
}) {
  const [shown, setShown] = useState<keyof typeof problems | 'lookup'>()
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
        const handle = parseHandle(raw)
        if (!handle) return setShown(raw.trim() ? 'malformed' : 'empty')
        setShown('lookup')
        onHandle(handle)
      }}
    >
      <label htmlFor={`${id}-input`}>Or use your GitHub handle</label>
      <div className="handle-row">
        <input
          id={`${id}-input`}
          name="handle"
          placeholder="octocat"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={(shown && shown !== 'lookup') || undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          onChange={() => {
            if (!busy) setShown(undefined)
          }}
        />
        {/* aria-disabled, not disabled, so the button keeps focus while GitHub answers. */}
        <button
          type="submit"
          className="button primary handle-button"
          aria-disabled={busy || undefined}
        >
          <SteadyWidthLabels busy={busy} />
        </button>
      </div>
      <div className="handle-message-slot">
        {message && (
          <p id={`${id}-error`} ref={messageLine} role="alert" className="handle-error">
            {message}
          </p>
        )}
      </div>
      <p role="status" className="visually-hidden">
        {busy ? 'Looking up your GitHub activity…' : ''}
      </p>
    </form>
  )
}
