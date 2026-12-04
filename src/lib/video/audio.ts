export function playAudio(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  from: number,
  duration: number,
) {
  const left = duration - from
  const src = ctx.createBufferSource()
  const gain = ctx.createGain()
  src.buffer = buffer
  gain.gain.setValueAtTime(1, ctx.currentTime + Math.max(0, left - 1.5))
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + left)
  src.connect(gain).connect(ctx.destination)
  src.start(ctx.currentTime, from, left)
  return src
}
