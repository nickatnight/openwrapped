import { useState } from 'react'

import { errorMessage } from '../errorMessage'
import { exportMp4, type ExportOptions } from './encode'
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

  async function saveImage(render: Render, { w, h }: Format, t: number, filename: string) {
    setError('')
    setSaving(true)
    try {
      await loadFonts(fontText)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error("This browser can't draw the image.")
      render(ctx, t)
      const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
      if (!png) throw new Error("This browser couldn't make the PNG.")
      downloadBlob(png, filename)
    } catch (e) {
      setError(`Saving the image failed: ${errorMessage(e)}`)
    }
    setSaving(false)
  }

  return { progress, saving, start, saveImage }
}

function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
