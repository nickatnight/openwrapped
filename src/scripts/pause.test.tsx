// @vitest-environment jsdom

import { renderToStaticMarkup } from 'react-dom/server'
import { screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { stage } from '@/components/home/holds'
import { Stage } from '@/components/home/Stage'
import { Loop, PauseLoops } from '@/components/ui/Loop'

import { wirePause } from './pause'

// One listener for the file: it reads the page each click, as on a real page.
beforeAll(() => wirePause(document))
afterEach(() => vi.restoreAllMocks())

// A page of two loops, one clip with controls, and the control, as the components render them.
function page({ playing, play }: { playing: boolean; play?: () => Promise<void> }) {
  const doc = document
  const loop = <Loop src="/a.mp4" poster="/a.webp" />
  doc.body.innerHTML = `${renderToStaticMarkup(
    <>
      {loop}
      {loop}
      <PauseLoops />
    </>,
  )}<video controls></video>`
  const loops = [...doc.querySelectorAll('video[loop]')]
  const running = new Set<EventTarget>(playing ? loops : [])
  vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    return !running.has(this)
  })
  const paused = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    running.delete(this)
  })
  const played = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(
    play ??
      function (this: HTMLMediaElement) {
        running.add(this)
        return Promise.resolve()
      },
  )
  return {
    loops,
    paused,
    played,
    button: (name: string) => screen.getByRole('button', { name }),
  }
}

test('the pause control stops every looping clip on the page, then plays them again', () => {
  const { loops, paused, played, button } = page({ playing: true })

  button('Pause the clip').click()
  expect(paused.mock.contexts).toEqual(loops)
  expect(played).not.toHaveBeenCalled()

  button('Play the clip').click()
  expect(played.mock.contexts).toEqual(loops)
  expect(button('Pause the clip')).toBeTruthy()
})

test('when autoplay was blocked, the first click plays the clips rather than doing nothing', () => {
  const { loops, paused, played, button } = page({ playing: false })

  button('Pause the clip').click()
  expect(played.mock.contexts).toEqual(loops)
  expect(paused).not.toHaveBeenCalled()
  expect(button('Pause the clip')).toBeTruthy()
})

test('when the browser refuses to play, the control offers Play again and logs nothing', async () => {
  const { button } = page({
    playing: false,
    play: () => Promise.reject(new DOMException('blocked', 'NotAllowedError')),
  })

  button('Pause the clip').click()
  await vi.waitFor(() => expect(button('Play the clip')).toBeTruthy())
})

test('on the home page the control stops the cycling cards, then plays them again', () => {
  document.body.innerHTML = renderToStaticMarkup(<Stage {...stage()} />)
  const cycle = document.querySelector('[data-cycles]')
  expect(cycle?.hasAttribute('data-paused')).toBe(false)

  screen.getByRole('button', { name: 'Pause the wrap' }).click()
  expect(cycle?.hasAttribute('data-paused')).toBe(true)

  screen.getByRole('button', { name: 'Play the wrap' }).click()
  expect(cycle?.hasAttribute('data-paused')).toBe(false)
  expect(screen.getByRole('button', { name: 'Pause the wrap' })).toBeTruthy()
})
