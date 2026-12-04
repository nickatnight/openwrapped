import { expect, test } from 'vitest'

import { currencyCode } from '@/lib/ingest/csv'
import type { RankingSlide } from '@/types/domain'

import { formatStat, rankingLines, topLabel } from './format'

const usd = { style: 'currency', currency: currencyCode('USD') } as const

test('formatStat counts money up and keeps its cents', () => {
  expect(
    formatStat({ kind: 'stat', title: 'Spent', value: 2916.87, format: usd }, 0.5, 'en-US'),
  ).toBe('$1,458.44')
  expect(
    formatStat({ kind: 'stat', title: 'Spent', value: 2916.87, format: usd }, 1, 'en-US'),
  ).toBe('$2,916.87')
})

test('formatStat counts whole numbers from zero to the value', () => {
  const rides = { kind: 'stat', title: 'Rides', value: 110 } as const
  expect(formatStat(rides, 0, 'en-US')).toBe('0')
  expect(formatStat(rides, 0.37, 'en-US')).toBe('41')
  expect(formatStat(rides, 1, 'en-US')).toBe('110')
  expect(formatStat({ kind: 'stat', title: 'Items', value: 1000 }, 0.5, 'en-US')).toBe('500')
})

test('formatStat defaults to the final value', () => {
  expect(formatStat({ kind: 'stat', title: 'Items', value: 1234 }, undefined, 'en-US')).toBe(
    '1,234',
  )
})

test('formatStat leaves names alone', () => {
  expect(formatStat({ kind: 'stat', title: 'Top city', value: 'San Francisco' }, 0.5)).toBe(
    'San Francisco',
  )
})

test('formatStat counts up in a non-English locale', () => {
  const eur = { style: 'currency', currency: currencyCode('EUR') } as const
  expect(
    formatStat({ kind: 'stat', title: 'Spent', value: 2916.87, format: eur }, 0.5, 'de-DE'),
  ).toBe('1.458,44 €')
  expect(formatStat({ kind: 'stat', title: 'Orders', value: 2_000_000 }, 0.5, 'de-DE')).toBe(
    '1.000.000',
  )
})

test('rankingLines numbers each item with its count and unit', () => {
  const slide: RankingSlide = {
    kind: 'ranking',
    title: 'Top shows',
    unit: 'sessions',
    items: [
      { label: 'Stranger Things', count: 2 },
      { label: 'The Bear', count: 1 },
    ],
  }
  expect(rankingLines(slide)).toEqual([
    '1. Stranger Things (2 sessions)',
    '2. The Bear (1 sessions)',
  ])
})

test('topLabel is the first item, or empty for an empty ranking', () => {
  const slide: RankingSlide = {
    kind: 'ranking',
    title: 'Top shows',
    unit: 'sessions',
    items: [{ label: 'The Bear', count: 3 }],
  }
  expect(topLabel(slide)).toBe('The Bear')
  expect(topLabel({ ...slide, items: [] })).toBe('')
})
