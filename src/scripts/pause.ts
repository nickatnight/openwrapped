export function wirePause(page: Document) {
  page.addEventListener('click', ({ target }) => {
    const button = target instanceof Element ? target.closest('[data-pauses-loops]') : null
    if (!button) return
    const loops = [...page.querySelectorAll<HTMLVideoElement>('video[loop]')]
    const [pauseLabel, playLabel] = button.querySelectorAll<HTMLElement>('span')
    const show = (playing: boolean) => {
      if (pauseLabel) pauseLabel.hidden = !playing
      if (playLabel) playLabel.hidden = playing
    }
    // The clips' own state, not the label: autoplay can be blocked (Low Power Mode, data saver).
    if (loops.some((video) => !video.paused)) {
      for (const video of loops) video.pause()
      show(false)
      return
    }
    show(true)
    for (const video of loops) video.play().catch(() => show(false))
  })
}
