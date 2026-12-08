// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'

import type { Slide } from '@/types/domain'

import { WrapSection } from './WrapSection'

test('two slides with one title and different details both show, with no duplicate-key error', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
  const slides: Slide[] = [
    { kind: 'stat', title: 'Busiest day', value: 'June 1', detail: '3 rides' },
    { kind: 'stat', title: 'Busiest day', value: 'June 2', detail: '3 orders' },
  ]
  render(<WrapSection wrap={{ name: 'Lyft', slides }} year={2026} />)
  const logged = errors.mock.calls.flat().join(' ')
  errors.mockRestore()
  expect(screen.getAllByRole('heading', { name: 'Busiest day' })).toHaveLength(2)
  expect(screen.getByText('3 rides')).toBeTruthy()
  expect(screen.getByText('3 orders')).toBeTruthy()
  expect(logged).not.toMatch(/same key/)
})
