import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
} from 'mediabunny'

import { playAudio } from './audio'
import type { Format } from './formats'
import type { Render } from './render'

const FPS = 30
const SAMPLE_RATE = 48000

export type ExportOptions = {
  render: Render
  duration: number
  format: Pick<Format, 'w' | 'h'>
  audio: AudioBuffer | null
  onProgress: (p: number) => void
}

export async function exportMp4({ render, duration, format, audio, onProgress }: ExportOptions) {
  const { w, h } = format
  // shortcut: WebCodecs only, no MediaRecorder fallback; add one if browsers without VideoEncoder matter.
  if (typeof VideoEncoder === 'undefined')
    throw new Error("This browser can't make video files. Try a recent Chrome, Edge or Safari.")
  const videoCodec = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], {
    width: w,
    height: h,
  })
  if (!videoCodec) throw new Error(`This browser can't make a ${w}×${h} video. Try another size.`)
  const audioCodec =
    audio &&
    (await getFirstEncodableAudioCodec(['aac', 'opus'], {
      numberOfChannels: 2,
      sampleRate: SAMPLE_RATE,
    }))
  if (audio && !audioCodec)
    throw new Error("This browser can't make the audio track. Remove the soundtrack to export.")

  let mixed: AudioBuffer | null = null
  if (audio) {
    const offline = new OfflineAudioContext(2, Math.ceil(duration * SAMPLE_RATE), SAMPLE_RATE)
    playAudio(offline, audio, 0, duration)
    mixed = await offline.startRendering()
  }

  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("This browser can't draw video frames.")
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: videoCodec, quality: QUALITY_HIGH })
  output.addVideoTrack(video, { frameRate: FPS })
  const sound = audioCodec
    ? new AudioBufferSource({ codec: audioCodec, quality: QUALITY_HIGH })
    : null
  if (sound) output.addAudioTrack(sound)

  try {
    await output.start()
    const frames = Math.ceil(duration * FPS)
    for (let i = 0; i < frames; i++) {
      render(ctx, i / FPS)
      await video.add(i / FPS, 1 / FPS)
      onProgress((i + 1) / frames)
    }
    if (sound && mixed) await sound.add(mixed)
    await output.finalize()
  } catch (e) {
    await output.cancel()
    throw e
  }
  const { buffer } = output.target
  if (!buffer) throw new Error('This browser made an empty video. Try exporting again.')
  return new Blob([buffer], { type: 'video/mp4' })
}
