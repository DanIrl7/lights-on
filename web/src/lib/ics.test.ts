import { describe, expect, it } from 'vitest'
import { mondayPlan } from '../test/fixtures'
import { planToIcs } from './ics'

const now = new Date('2026-12-11T09:30:00.000Z')
const unfold = (ics: string) => ics.replace(/\r\n /g, '')

describe('planToIcs', () => {
  it('lists the power times as free time and each task with a reminder, in local time', () => {
    const ics = planToIcs(mondayPlan, now)
    const lines = ics.split('\r\n')

    expect(lines[0]).toBe('BEGIN:VCALENDAR')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(lines.filter((line) => line === 'BEGIN:VEVENT')).toHaveLength(4)
    expect(ics).toContain(
      'UID:power-1-2026-12-14-300@lights-on\r\nDTSTAMP:20261211T093000Z\r\nDTSTART:20261214T050000\r\nDTEND:20261214T090000\r\nSUMMARY:Power on in Roma\\, Lusaka\r\nTRANSP:TRANSPARENT',
    )
    expect(ics).toContain('UID:task-7@lights-on')
    expect(ics).toContain('DTSTART:20261214T060000\r\nDTEND:20261214T070000\r\nSUMMARY:Borehole pump')
    expect(ics).toContain('DESCRIPTION:Fill the tank\\nWith power. Planned with Lights On.')
    expect(unfold(ics)).toContain('DESCRIPTION:15 min without power. Planned with Lights On.')
    expect(ics).toContain('TRIGGER:-PT10M')
  })

  it('ends a task that runs to midnight at 00:00 the next day', () => {
    const late = { ...mondayPlan.tasks[0], start: 1380, minutes: 60 }
    expect(planToIcs({ ...mondayPlan, tasks: [late] }, now)).toContain(
      'DTSTART:20261214T230000\r\nDTEND:20261215T000000',
    )
  })

  it('escapes notes and keeps every line within 75 bytes', () => {
    const note = 'Wash: whites, then colours; leave the door open\nand hang everything outside before the rain at five'
    const ics = planToIcs({ ...mondayPlan, tasks: [{ ...mondayPlan.tasks[0], note }] }, now)

    expect(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true)
    expect(unfold(ics)).toContain(
      'DESCRIPTION:Wash: whites\\, then colours\\; leave the door open\\nand hang everything outside before the rain at five\\nWith power.',
    )
  })
})
