import { optedOut, privacySignal, trySaveOptOut } from './analytics'

export const optOutStatus = (out: boolean, saved = true) =>
  !saved
    ? "Your browser couldn't save this, so it only lasts until you leave this page."
    : out
      ? "You're opted out. This browser won't be counted."
      : 'This browser is counted, with no cookies. Untick the box to stop.'

/** The element IDs PrivacyPage renders and wireOptOut drives. */
export const optOutIds = {
  choice: 'count-choice',
  box: 'count-my-visits',
  status: 'count-status',
  signal: 'privacy-signal',
} as const

export function wireOptOut(page: ParentNode) {
  const choice = page.querySelector(`#${optOutIds.choice}`)
  const box = page.querySelector<HTMLInputElement>(`#${optOutIds.box}`)
  const status = page.querySelector(`#${optOutIds.status}`)
  const signal = page.querySelector<HTMLElement>(`#${optOutIds.signal}`)
  if (!choice || !box || !status || !signal) return
  if (privacySignal()) {
    choice.remove()
    status.remove()
    signal.hidden = false
    return
  }
  const show = (out: boolean, saved: boolean) => {
    box.checked = !out
    status.textContent = optOutStatus(out, saved)
  }
  show(optedOut(), true)
  // Only now, so the load-time text isn't announced; changes after a click are.
  status.setAttribute('role', 'status')
  box.addEventListener('change', () => show(!box.checked, trySaveOptOut(!box.checked)))
}
