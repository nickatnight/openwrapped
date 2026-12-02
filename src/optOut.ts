import { optedOut, privacySignal, trySaveOptOut } from './analytics'

export const optOutStatus = (out: boolean, saved = true) =>
  !saved
    ? "Your browser couldn't save this, so it only lasts until you leave this page."
    : out
      ? "You're opted out. This browser won't be counted."
      : 'This browser is counted, with no cookies. Untick the box to stop.'

/** Runs the privacy page's Count my visits box, which the build renders ticked. */
export function wireOptOut(page: ParentNode) {
  const box = page.querySelector<HTMLInputElement>('#count-my-visits')
  const status = page.querySelector('#count-status')
  const signal = page.querySelector<HTMLElement>('#privacy-signal')
  if (!box || !status || !signal) return
  if (privacySignal()) {
    box.closest('.choice')?.remove()
    status.remove()
    signal.hidden = false
    return
  }
  const show = (out: boolean, saved: boolean) => {
    box.checked = !out
    status.textContent = optOutStatus(out, saved)
  }
  show(optedOut(), true)
  box.addEventListener('change', () => show(!box.checked, trySaveOptOut(!box.checked)))
}
