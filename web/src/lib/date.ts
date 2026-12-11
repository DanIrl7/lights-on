// Days are plain YYYY-MM-DD strings, the API's format. Arithmetic runs in UTC so a clock change can't shift a day.

const midnightUtc = (date: string) => new Date(`${date}T00:00:00Z`)

/** True for a real calendar date written as YYYY-MM-DD ("2026-02-30" is not one). */
export function isIsoDate(text: string | null): text is string {
  if (text === null || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = midnightUtc(text)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
}

/** Today in the browser's own time zone. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function addDays(date: string, days: number): string {
  const result = midnightUtc(date)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

const longDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12-14" → "Monday, 14 December 2026". */
export const formatDate = (date: string) => longDate.format(midnightUtc(date))

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' })

/** "2026-12-14" → "Monday". */
export const formatWeekday = (date: string) => weekday.format(midnightUtc(date))
