import { useId, useRef, useState } from 'react'

const titles = {
  idle: 'Drop export ZIPs here',
  over: 'Let go to read them',
  reading: 'Reading your files…',
}

export function DropZone({ busy, onFiles }: { busy: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false)
  const depth = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const title = useId()
  const state = busy ? 'reading' : over ? 'over' : 'idle'
  const pick = (files: FileList | null) => {
    if (files?.length) onFiles([...files])
  }
  return (
    <fieldset
      className="drop"
      data-state={state}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        depth.current++
        setOver(true)
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        depth.current = Math.max(0, depth.current - 1)
        if (!depth.current) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        depth.current = 0
        setOver(false)
        pick(e.dataTransfer.files)
      }}
    >
      <legend id={title} className="drop-title">
        {titles[state]}
      </legend>
      {/* A real button, not a label around the input (a button may not sit in a label); it opens the hidden picker. */}
      <button
        type="button"
        className="button primary drop-button"
        onClick={() => input.current?.click()}
      >
        Choose files
      </button>
      <span className="drop-hint">ZIP or CSV, several at once is fine</span>
      <input
        ref={input}
        hidden
        type="file"
        multiple
        accept=".zip,.csv"
        aria-labelledby={title}
        onChange={(e) => pick(e.target.files)}
      />
    </fieldset>
  )
}
