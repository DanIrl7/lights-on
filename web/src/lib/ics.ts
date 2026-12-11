import type { Plan, Span } from '../schemas/api'
import { addDays } from './date'
import { capitalise, statusText } from './format'

const CRLF = '\r\n'
const bytes = new TextEncoder()

/** "2026-12-14" and 390 → "20261214T063000", 1440 → the next day at 00:00. Local time with no zone, like the plan. */
function at(date: string, minutes: number): string {
  const day = addDays(date, Math.floor(minutes / 1440)).replaceAll('-', '')
  const time = minutes % 1440
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${day}T${pad(Math.floor(time / 60))}${pad(time % 60)}00`
}

/** Calendar text escapes backslashes, semicolons, commas and line breaks. */
const text = (value: string) => value.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n')

/** Lines over 75 bytes carry on in the next line, after a space. */
function fold(line: string): string {
  const lines: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const length = bytes.encode(char).length
    if (size + length > 75) {
      lines.push(current)
      current = ' '
      size = 1
    }
    current += char
    size += length
  }
  lines.push(current)
  return lines.join(CRLF)
}

/**
 * The day as a calendar file (iCalendar): each task with a reminder 10 minutes before, and the power times as free
 * time. Exporting a day again updates its events, since their ids stay the same.
 */
export function planToIcs(plan: Plan, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const event = (id: string, span: Span, summary: string, extra: string[]) => [
    'BEGIN:VEVENT',
    `UID:${id}@lights-on`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${at(plan.date, span.start)}`,
    `DTEND:${at(plan.date, span.end)}`,
    `SUMMARY:${text(summary)}`,
    ...extra,
    'END:VEVENT',
  ]
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lights On//Day plan//EN',
    'CALSCALE:GREGORIAN',
    ...plan.powerOn.flatMap((span) =>
      event(`power-${plan.area.id}-${plan.date}-${span.start}`, span, `Power on in ${plan.area.name}`, [
        'TRANSP:TRANSPARENT',
      ]),
    ),
    ...plan.tasks.flatMap((task) => {
      const status = `${capitalise(statusText(task.status, task.outageMinutes))}. Planned with Lights On.`
      return event(`task-${task.id}`, { start: task.start, end: task.start + task.minutes }, task.appliance.name, [
        `DESCRIPTION:${text([task.note, status].filter(Boolean).join('\n'))}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${text(task.appliance.name)}`,
        'TRIGGER:-PT10M',
        'END:VALARM',
      ])
    }),
    'END:VCALENDAR',
  ]
  return lines.map(fold).join(CRLF) + CRLF
}
