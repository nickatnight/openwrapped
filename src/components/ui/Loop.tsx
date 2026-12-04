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

// One control pauses everything that moves on the page: looping clips and cycling cards (WCAG 2.2.2).
export function PauseLoops({ what = 'clip' }: { what?: 'clip' | 'wrap' }) {
  return (
    <button type="button" className="pause" data-pauses-loops>
      <span>Pause the {what}</span>
      <span hidden>Play the {what}</span>
    </button>
  )
}
