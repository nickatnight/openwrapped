// Every loop is a 480x270 clip.
export function Loop({ src, poster }: { src: string; poster: string }) {
  return (
    <span className="clip" aria-hidden="true">
      <video autoPlay muted loop playsInline poster={poster} width={480} height={270}>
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
