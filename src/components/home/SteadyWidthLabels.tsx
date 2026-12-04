/** Both labels take the same cell, so the button keeps its width when it switches to the pending one. */
export function SteadyWidthLabels({
  busy,
  idle,
  pending,
}: {
  busy: boolean
  idle: string
  pending: string
}) {
  return (
    <span className="steady">
      <span aria-hidden={busy || undefined}>{idle}</span>
      <span aria-hidden={!busy || undefined}>{pending}</span>
    </span>
  )
}

export const SampleLabels = ({ busy }: { busy: boolean }) => (
  <SteadyWidthLabels busy={busy} idle="See a sample wrap" pending="Opening sample…" />
)
