import { useState } from 'react'

import { errorMessage } from '../errorMessage'
import { exportMp4, type ExportOptions } from './encode'
import { loadFonts } from './fonts'

export function useExport(setError: (message: string) => void) {
  const [progress, setProgress] = useState<number | null>(null)

  async function start(options: Omit<ExportOptions, 'onProgress'>, filename: string) {
    setError('')
    setProgress(0)
    try {
      await loadFonts()
      downloadBlob(await exportMp4({ ...options, onProgress: setProgress }), filename)
    } catch (e) {
      setError(`Export failed: ${errorMessage(e)}`)
    }
    setProgress(null)
  }

  return { progress, start }
}

function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
