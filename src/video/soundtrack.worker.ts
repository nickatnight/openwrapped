import { composeSoundtrack, sampleRate } from './music'
import type { Scenes } from './timeline'

export type BeatRequest = { id: number; scenes: Scenes }
export type BeatReply = { id: number; channels: Float32Array<ArrayBuffer>[]; sampleRate: number }

addEventListener('message', ({ data }: MessageEvent<BeatRequest>) => {
  const channels = composeSoundtrack(data.scenes)
  const reply: BeatReply = { id: data.id, channels, sampleRate }
  postMessage(reply, { transfer: channels.map((c) => c.buffer) })
})
