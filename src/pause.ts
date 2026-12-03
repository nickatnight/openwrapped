// WCAG 2.2.2: the page's looping clips stop and start from one visible control (PauseLoops in src/ui/Loop.tsx).
export function wirePause(page: Document) {
  page.addEventListener('click', ({ target }) => {
    const button = target instanceof Element ? target.closest('.pause') : null
    if (!button) return
    const labels = button.querySelectorAll<HTMLElement>('span')
    const pausing = labels[0]?.hidden === false
    for (const label of labels) label.hidden = !label.hidden
    for (const video of page.querySelectorAll<HTMLVideoElement>('video[loop]')) {
      if (pausing) video.pause()
      else void video.play()
    }
  })
}
