export function wirePause(page: Document) {
  page.addEventListener('click', ({ target }) => {
    const button = target instanceof Element ? target.closest('[data-pauses-loops]') : null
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
