// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import { wirePause } from './pause'
import { Loop, PauseLoops } from './ui/Loop'

test('the pause control stops every looping clip on the page, then plays them again', () => {
  const loop = <Loop src="/a.mp4" poster="/a.webp" width={432} height={768} />
  document.body.innerHTML = `${renderToStaticMarkup(
    <>
      {loop}
      {loop}
      <PauseLoops />
    </>,
  )}<video controls></video>`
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
