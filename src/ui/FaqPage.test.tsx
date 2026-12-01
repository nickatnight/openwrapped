// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, expect, test, vi } from 'vitest'

import { vendors } from '../vendors'
import { FaqPage } from './FaqPage'
import { Layout } from './Layout'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

const answerTo = (question: string) =>
  screen.getByRole('heading', { level: 2, name: question }).nextElementSibling as HTMLElement

test('the FAQ has one title and a heading for each question', () => {
  render(<FaqPage />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
    'What is OpenWrapped?',
    'Which services work?',
    'How do I get my data?',
    'Are my files uploaded anywhere?',
    'Why only 2026?',
    'Which browsers can make the video?',
    'What does the analytics collect?',
    'Is it free, and who makes it?',
  ])
})

test('the services answer lists every supported service', () => {
  render(<FaqPage />)
  const items = within(answerTo('Which services work?')).getAllByRole('listitem')
  expect(items.map((li) => li.textContent)).toEqual(vendors.map((v) => v.name))
})

test('the FAQ points to the export steps and to the privacy page', () => {
  render(<FaqPage />)
  expect(within(answerTo('How do I get my data?')).getByRole('link').getAttribute('href')).toBe(
    `${import.meta.env.BASE_URL}#how`,
  )
  expect(
    within(answerTo('What does the analytics collect?')).getByRole('link').getAttribute('href'),
  ).toBe(`${import.meta.env.BASE_URL}privacy.html`)
})

test('the FAQ page has no axe violations, with page counting on and off', async () => {
  const violations = async () =>
    (await axe.run(document.body)).violations.map(
      (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    )
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(
    <Layout page="faq">
      <FaqPage />
    </Layout>,
  )
  expect(screen.getByText(/umami cloud/i)).toBeTruthy()
  expect(await violations()).toEqual([])

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(
    <Layout page="faq">
      <FaqPage />
    </Layout>,
  )
  expect(await violations()).toEqual([])
})

test('the analytics answer names Umami only when page counting is on', () => {
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '00000000-0000-4000-8000-000000000000')
  render(<FaqPage />)
  expect(answerTo('What does the analytics collect?').textContent).toMatch(
    /Umami Cloud.*one visitor for about a month.*no cookies/,
  )

  cleanup()
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', '')
  render(<FaqPage />)
  expect(answerTo('What does the analytics collect?').textContent).toMatch(/^Nothing\./)
  expect(screen.queryByText(/umami/i)).toBeNull()
})
