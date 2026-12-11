import { describe, expect, it } from 'vitest'
import { parseSchedule } from './scheduleImport'

describe('parseSchedule', () => {
  it('reads a day with several windows', () => {
    expect(parseSchedule('Monday: 05:00–09:00, 17:00 - 21:00')).toEqual({
      windows: [
        { weekday: 'mon', start: 300, end: 540 },
        { weekday: 'mon', start: 1020, end: 1260 },
      ],
      problems: [],
    })
  })

  it.each([
    ['Mon-Wed', ['mon', 'tue', 'wed']],
    ['Mon – Fri', ['mon', 'tue', 'wed', 'thu', 'fri']],
    ['Mon, Wed & Fri', ['mon', 'wed', 'fri']],
    ['tues/thurs', ['tue', 'thu']],
    ['Sat to Mon', ['mon', 'sat', 'sun']],
    ['weekdays', ['mon', 'tue', 'wed', 'thu', 'fri']],
    ['Weekends', ['sat', 'sun']],
    ['Every day', ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']],
  ])('reads the days in “%s”', (days, expected) => {
    expect(parseSchedule(`${days} 06:00-10:00`).windows.map((w) => w.weekday)).toEqual(expected)
  })

  it('accepts other ways of writing times and treats 00:00 or 24:00 as the end of the day', () => {
    expect(parseSchedule('Sun 6h00 to 9.30, 18:00-00:00\nSat 20:00-24:00').windows).toEqual([
      { weekday: 'sat', start: 1200, end: 1440 },
      { weekday: 'sun', start: 360, end: 570 },
      { weekday: 'sun', start: 1080, end: 1440 },
    ])
  })

  it('carries a window past midnight on to the next day, Sunday into Monday', () => {
    expect(parseSchedule('Sun 22:00-02:00').windows).toEqual([
      { weekday: 'mon', start: 0, end: 120 },
      { weekday: 'sun', start: 1320, end: 1440 },
    ])
  })

  it('reports lines it cannot read and keeps the rest', () => {
    const result = parseSchedule(
      [
        'Mon 05:00-09:00',
        '',
        'Power returns at 18:00',
        'Funday 06:00-08:00',
        'Tue 06:00',
        'Wed 25:00-26:00',
        'Thu 08:00-08:00',
      ].join('\n'),
    )

    expect(result.windows).toEqual([{ weekday: 'mon', start: 300, end: 540 }])
    expect(result.problems.map((p) => [p.line, p.message])).toEqual([
      [3, 'Start the line with a day, like “Mon”, “Mon–Fri” or “weekdays”.'],
      [4, 'Start the line with a day, like “Mon”, “Mon–Fri” or “weekdays”.'],
      [5, 'Write each window as a range, like 06:00–10:00.'],
      [6, '“25:00-26:00” isn’t a valid time range.'],
      [7, '“08:00-08:00” is empty.'],
    ])
    expect(result.problems[0].text).toBe('Power returns at 18:00')
  })

  it('reports a line with no times at all', () => {
    expect(parseSchedule('Monday all day').problems).toEqual([
      { line: 1, text: 'Monday all day', message: 'No times found. Write them like 06:00–10:00.' },
    ])
  })
})
