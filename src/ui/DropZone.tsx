import { useRef, useState } from 'react'

const titles = {
  idle: 'Drop export ZIPs here',
  over: 'Let go to read them',
  reading: 'Reading your files…',
}

export function DropZone({ busy, onFiles }: { busy: boolean; onFiles: (files: File[]) => void }) {
  const [over, setOver] = useState(false)
  const depth = useRef(0)
  const state = busy ? 'reading' : over ? 'over' : 'idle'
  const pick = (files: FileList | null) => {
    if (files?.length) onFiles([...files])
  }
  return (
    <label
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
      <span className="drop-title">{titles[state]}</span>
      <span className="drop-button">or choose files</span>
      <span className="drop-hint">ZIP, CSV or JSON, several at once is fine</span>
      <input
        className="visually-hidden"
        type="file"
        multiple
        accept=".zip,.csv,.json"
        onChange={(e) => pick(e.target.files)}
      />
    </label>
  )
}
