import { describe, expect, it } from 'vitest'
import { arcPath, conflictOf, lanes, minutesAt, moveBy, pointAt, resizeBy, turnBetween } from './ring'

const near = (p: { x: number; y: number }) => ({ x: Number(p.x.toFixed(6)) + 0, y: Number(p.y.toFixed(6)) + 0 })

describe('pointAt', () => {
  it.each([
    [0, { x: 0, y: -100 }],
    [360, { x: 100, y: 0 }],
    [720, { x: 0, y: 100 }],
    [1080, { x: -100, y: 0 }],
    [1440, { x: 0, y: -100 }],
  ])('puts %i minutes at the right clock position', (minutes, expected) => {
    expect(near(pointAt(minutes, 100))).toEqual(expected)
  })
})

describe('arcPath', () => {
  it('draws a quarter-day band clockwise on the outside and back on the inside', () => {
    expect(arcPath(0, 360, 80, 100)).toBe('M 0 -100 A 100 100 0 0 1 100 0 L 80 0 A 80 80 0 0 0 0 -80 Z')
  })

  it('sets the large-arc flag for more than half a day', () => {
    expect(arcPath(0, 1080, 80, 100)).toBe('M 0 -100 A 100 100 0 1 1 -100 0 L -80 0 A 80 80 0 1 0 0 -80 Z')
  })

  it('draws a whole day as two half rings', () => {
    expect(arcPath(0, 1440, 80, 100)).toBe(`${arcPath(0, 720, 80, 100)} ${arcPath(720, 1440, 80, 100)}`)
  })
})

describe('minutesAt', () => {
  it.each([
    [{ x: 0, y: -50 }, 0],
    [{ x: 50, y: 0 }, 360],
    [{ x: 0, y: 50 }, 720],
    [{ x: -50, y: 0 }, 1080],
  ])('reads %o as %i minutes', (point, minutes) => {
    expect(minutesAt(point)).toBe(minutes)
  })

  it('snaps to the nearest 15 minutes and turns just before midnight into 0', () => {
    expect(minutesAt(pointAt(367, 90))).toBe(360)
    expect(minutesAt(pointAt(368, 90))).toBe(375)
    expect(minutesAt(pointAt(1435, 90))).toBe(0)
  })

  it('round-trips every 15-minute step', () => {
    for (let m = 0; m < 1440; m += 15) expect(minutesAt(pointAt(m, 120))).toBe(m)
  })
})

describe('lanes', () => {
  const task = (start: number, minutes: number) => ({ start, minutes })

  it('keeps tasks that don’t overlap on the outer lane, including back to back', () => {
    expect(lanes([task(360, 60), task(420, 30), task(1020, 120)])).toEqual([0, 0, 0])
  })

  it('moves an overlapping task inwards and reuses lanes once they are free', () => {
    expect(lanes([task(360, 180), task(375, 60), task(390, 15), task(435, 60)])).toEqual([0, 1, 2, 1])
  })

  it('works on tasks in any order and answers in that order', () => {
    expect(lanes([task(435, 60), task(360, 180), task(375, 60)])).toEqual([1, 0, 1])
  })

  it('returns nothing for no tasks', () => {
    expect(lanes([])).toEqual([])
  })
})

describe('moving and resizing', () => {
  it('moves by steps but never past either end of the day', () => {
    expect(moveBy({ start: 360, minutes: 60 }, 15)).toEqual({ start: 375, minutes: 60 })
    expect(moveBy({ start: 0, minutes: 60 }, -15)).toEqual({ start: 0, minutes: 60 })
    expect(moveBy({ start: 1380, minutes: 60 }, 15)).toEqual({ start: 1380, minutes: 60 })
  })

  it('resizes from the end, between 15 minutes and midnight', () => {
    expect(resizeBy({ start: 360, minutes: 60 }, -15)).toEqual({ start: 360, minutes: 45 })
    expect(resizeBy({ start: 360, minutes: 15 }, -15)).toEqual({ start: 360, minutes: 15 })
    expect(resizeBy({ start: 1380, minutes: 60 }, 15)).toEqual({ start: 1380, minutes: 60 })
  })
})

describe('conflictOf', () => {
  const powerOn = [
    { start: 300, end: 540 },
    { start: 1020, end: 1260 },
  ]

  it.each([
    [
      { start: 360, minutes: 60 },
      { status: 'ok', outageMinutes: 0 },
    ],
    [
      { start: 480, minutes: 90 },
      { status: 'partial', outageMinutes: 30 },
    ],
    [
      { start: 600, minutes: 60 },
      { status: 'outage', outageMinutes: 60 },
    ],
    [
      { start: 300, minutes: 960 },
      { status: 'partial', outageMinutes: 480 },
    ],
  ])('rates %o against two power windows', (placement, expected) => {
    expect(conflictOf(placement, powerOn)).toEqual(expected)
  })

  it('counts everything as outage on a day without power', () => {
    expect(conflictOf({ start: 0, minutes: 30 }, [])).toEqual({ status: 'outage', outageMinutes: 30 })
  })
})

describe('turnBetween', () => {
  it.each([
    [360, 420, 60],
    [420, 360, -60],
    [1425, 15, 30],
    [15, 1425, -30],
    [0, 720, -720],
  ])('goes the short way from %i to %i', (from, to, expected) => {
    expect(turnBetween(from, to)).toBe(expected)
  })
})
