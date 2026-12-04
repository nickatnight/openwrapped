import { useState } from 'react'
import { Zip, ZipPassThrough } from 'fflate'

import { track } from '@/lib/analytics'
import { errorMessage } from '@/lib/errorMessage'
import { type ExportOptions, exportMp4 } from '@/lib/video/encode'
import { loadFonts } from '@/lib/video/fonts'
import type { Format } from '@/lib/video/formats'
import type { Render } from '@/lib/video/render'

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
      const pngs: [string, Uint8Array][] = []
      for (const { name, t } of cards) {
        render(ctx, t)
        const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
        if (!png) throw new Error("This browser couldn't make the PNG.")
        pngs.push([name, new Uint8Array(await png.arrayBuffer())])
      }
      downloadBlob(storedZip(pngs), filename)
    } catch (e) {
      setError(`Saving the cards failed: ${errorMessage(e)}`)
    }
    setSaving(false)
  }

  return { progress, saving, start, saveCards }
}

// fflate shares the index chunk with ingest: Zip adds 1.5 kB gzip there, zipSync's deflate 3.4 kB.
function storedZip(files: [string, Uint8Array][]) {
  const parts: Uint8Array<ArrayBuffer>[] = []
  const zip = new Zip((err, chunk) => {
    if (err) throw err
    parts.push(new Uint8Array(chunk))
  })
  for (const [name, data] of files) {
    const file = new ZipPassThrough(name)
    zip.add(file)
    file.push(data, true)
  }
  zip.end()
  return new Blob(parts, { type: 'application/zip' })
}

function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  track('save')
}
