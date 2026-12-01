import { useState } from 'react'
import { Zip, ZipPassThrough } from 'fflate'

import { errorMessage } from '../errorMessage'
import { type ExportOptions, exportMp4 } from './encode'
import { loadFonts } from './fonts'
import type { Format } from './formats'
import type { Render } from './render'

export function useExport(setError: (message: string) => void, fontText: string) {
  const [progress, setProgress] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)

  async function start(options: Omit<ExportOptions, 'onProgress'>, filename: string) {
    setError('')
    setProgress(0)
    try {
      await loadFonts(fontText)
      downloadBlob(await exportMp4({ ...options, onProgress: setProgress }), filename)
    } catch (e) {
      setError(`Export failed: ${errorMessage(e)}`)
    }
    setProgress(null)
  }

  async function saveCards(
    render: Render,
    { w, h }: Format,
    cards: { name: string; t: number }[],
    filename: string,
  ) {
    setError('')
    setSaving(true)
    try {
      await loadFonts(fontText)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error("This browser can't draw the cards.")
      const parts: Uint8Array<ArrayBuffer>[] = []
      const zip = new Zip((err, chunk) => {
        if (err) throw err
        parts.push(new Uint8Array(chunk))
      })
      for (const { name, t } of cards) {
        render(ctx, t)
        const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
        if (!png) throw new Error("This browser couldn't make the PNG.")
        // PNGs are already compressed, so they are stored as they are. Storing also keeps fflate's
        // deflate code, which zipSync would pull in, out of the index page's shared fflate chunk.
        const file = new ZipPassThrough(name)
        zip.add(file)
        file.push(new Uint8Array(await png.arrayBuffer()), true)
      }
      zip.end()
      downloadBlob(new Blob(parts, { type: 'application/zip' }), filename)
    } catch (e) {
      setError(`Saving the cards failed: ${errorMessage(e)}`)
    }
    setSaving(false)
  }

  return { progress, saving, start, saveCards }
}

function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
