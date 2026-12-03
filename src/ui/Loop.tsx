export function Loop({
  src,
  poster,
  width,
  height,
}: {
  src: string
  poster: string
  width: number
  height: number
}) {
  return (
    <span className="clip" aria-hidden="true">
      <video autoPlay muted loop playsInline poster={poster} width={width} height={height}>
        <source media="(prefers-reduced-motion: no-preference)" src={src} type="video/mp4" />
      </video>
    </span>
  )
}

export function PauseLoops() {
  return (
    <button type="button" className="pause" data-pauses-loops>
      <span>Pause the clip</span>
      <span hidden>Play the clip</span>
    </button>
  )
}
