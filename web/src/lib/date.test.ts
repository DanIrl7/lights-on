import { describe, expect, it } from 'vitest'
import { addDays, formatDate, isIsoDate, today } from './date'

describe('dates', () => {
  it.each([
    ['2026-12-14', true],
    ['2028-02-29', true],
    ['2026-02-30', false],
    ['2026-13-01', false],
    ['14/12/2026', false],
    ['tomorrow', false],
    [null, false],
  ])('knows whether %s is a date', (text, expected) => {
    expect(isIsoDate(text)).toBe(expected)
  })

  it('reads today from the local clock', () => {
    expect(today(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('writes the date out in full', () => {
    expect(formatDate('2026-12-14')).toBe('Monday, 14 December 2026')
  })
})
