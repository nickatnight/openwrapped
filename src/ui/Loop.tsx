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

/** Pauses and plays every looping clip on the page; src/pause.ts handles the click, so it works on static pages. */
export function PauseLoops() {
  return (
    <button type="button" className="pause">
      <span>Pause the clip</span>
      <span hidden>Play the clip</span>
    </button>
  )
}
