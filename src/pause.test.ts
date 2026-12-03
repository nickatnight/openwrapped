// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { wirePause } from './pause'

test('the pause control stops every looping clip on the page, then plays them again', () => {
  document.body.innerHTML = `
    <video loop></video>
    <video loop></video>
    <video controls></video>
    <button type="button" class="pause" data-pauses-loops><span>Pause the clip</span><span hidden>Play the clip</span></button>`
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  wirePause(document)
  const loops = [...document.querySelectorAll('video[loop]')]

  screen.getByRole('button', { name: 'Pause the clip' }).click()
  expect(pause.mock.contexts).toEqual(loops)
  expect(play).not.toHaveBeenCalled()

  screen.getByRole('button', { name: 'Play the clip' }).click()
  expect(play.mock.contexts).toEqual(loops)
  expect(screen.getByRole('button', { name: 'Pause the clip' })).toBeTruthy()
})
