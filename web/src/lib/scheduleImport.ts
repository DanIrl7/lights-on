import { weekdays, type PowerWindow, type Weekday } from '../schemas/api'
import { parseTime } from './time'

export type ImportProblem = { line: number; text: string; message: string }
export type ImportResult = { windows: PowerWindow[]; problems: ImportProblem[] }

const aliases: Record<string, Weekday> = {
  mon: 'mon',
  monday: 'mon',
  tue: 'tue',
  tues: 'tue',
  tuesday: 'tue',
  wed: 'wed',
  weds: 'wed',
  wednesday: 'wed',
  thu: 'thu',
  thur: 'thu',
  thurs: 'thu',
  thursday: 'thu',
  fri: 'fri',
  friday: 'fri',
  sat: 'sat',
  saturday: 'sat',
  sun: 'sun',
  sunday: 'sun',
}

const groups: Record<string, readonly Weekday[]> = {
  daily: weekdays,
  'every day': weekdays,
  everyday: weekdays,
  weekdays: weekdays.slice(0, 5),
  weekends: ['sat', 'sun'],
  weekend: ['sat', 'sun'],
}

const TIME = String.raw`\d{1,2}[:h.]\d{2}`
const DASH = String.raw`\s*(?:-|–|—|to)\s*`
const RANGE = new RegExp(`(${TIME})${DASH}(${TIME})`, 'gi')

/** "Mon", "Mon–Fri", "Mon, Wed & Fri", "weekdays" → the weekdays it names, or null. */
function parseDays(text: string): Weekday[] | null {
  const days = new Set<Weekday>()
  const parts = text
    .toLowerCase()
    .replace(/[:]/g, ' ')
    .split(/,|\/|&|\band\b/)
    .map((part) => part.trim())
  for (const part of parts) {
    if (part === '') continue
    if (groups[part]) {
      groups[part].forEach((day) => days.add(day))
      continue
    }
    const range = new RegExp(`^([a-z]+)${DASH}([a-z]+)$`).exec(part)
    if (range) {
      const from = aliases[range[1]]
      const to = aliases[range[2]]
      if (!from || !to) return null
      // Walk forward through the week, so "Sat–Mon" wraps past Sunday.
      for (let i = weekdays.indexOf(from); ; i = (i + 1) % 7) {
        days.add(weekdays[i])
        if (weekdays[i] === to) break
      }
      continue
    }
    if (!aliases[part]) return null
    days.add(aliases[part])
  }
  return days.size > 0 ? [...days] : null
}

const nextDay = (day: Weekday) => weekdays[(weekdays.indexOf(day) + 1) % 7]

/**
 * Reads a pasted schedule, one line per day or group of days:
 *
 *     Mon–Fri 05:00–09:00, 17:00–21:00
 *     Saturday: 22:00 to 02:00
 *
 * A window past midnight continues on the next day. Unreadable lines come back as problems.
 */
export function parseSchedule(text: string): ImportResult {
  const windows: PowerWindow[] = []
  const problems: ImportProblem[] = []

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    if (line === '') return
    const problem = (message: string) => problems.push({ line: index + 1, text: line, message })

    const firstTime = line.search(new RegExp(TIME))
    if (firstTime === -1) return problem('No times found. Write them like 06:00–10:00.')
    const days = parseDays(line.slice(0, firstTime))
    if (!days) return problem('Start the line with a day, like “Mon”, “Mon–Fri” or “weekdays”.')
    const ranges = [...line.slice(firstTime).matchAll(RANGE)]
    if (ranges.length === 0) return problem('Write each window as a range, like 06:00–10:00.')

    const found: PowerWindow[] = []
    for (const [match, from, to] of ranges) {
      const start = parseTime(from)
      const end = parseTime(to)
      if (start === null || end === null || start === 1440) return problem(`“${match}” isn’t a valid time range.`)
      const stop = end === 0 ? 1440 : end
      if (stop === start) return problem(`“${match}” is empty.`)
      for (const day of days) {
        if (stop > start) {
          found.push({ weekday: day, start, end: stop })
        } else {
          found.push({ weekday: day, start, end: 1440 }, { weekday: nextDay(day), start: 0, end: stop })
        }
      }
    }
    windows.push(...found)
  })

  windows.sort((a, b) => weekdays.indexOf(a.weekday) - weekdays.indexOf(b.weekday) || a.start - b.start)
  return { windows, problems }
}
