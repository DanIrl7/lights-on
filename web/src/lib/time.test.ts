import { describe, expect, it } from 'vitest'
import { formatMinutes, parseTime } from './time'

describe('formatMinutes', () => {
  it.each([
    [0, '00:00'],
    [360, '06:00'],
    [765, '12:45'],
    [1440, '24:00'],
  ])('%i → %s', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })
})

describe('parseTime', () => {
  it.each([
    ['06:00', 360],
    ['6:00', 360],
    [' 17h30 ', 1050],
    ['09.15', 555],
    ['00:00', 0],
    ['24:00', 1440],
  ])('%s → %i', (text, minutes) => {
    expect(parseTime(text)).toBe(minutes)
  })

  it.each(['', '6', '06:60', '25:00', '24:15', '6pm', '06:0'])('rejects %j', (text) => {
    expect(parseTime(text)).toBeNull()
  })

  it('round-trips with formatMinutes', () => {
    for (let m = 0; m <= 1440; m += 15) expect(parseTime(formatMinutes(m))).toBe(m)
  })
})
