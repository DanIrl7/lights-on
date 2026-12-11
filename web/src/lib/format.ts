import type { ConflictStatus, Weekday } from '../schemas/api'

export const dayNames: Record<Weekday, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
}

/** 750 → "750 W", 3000 → "3 kW", 2500 → "2.5 kW". */
export function formatWatts(watts: number): string {
  return watts >= 1000 ? `${watts / 1000} kW` : `${watts} W`
}

/** 480 → "8 h", 450 → "7.5 h", 45 → "0.75 h". */
export function formatHours(minutes: number): string {
  return `${Number((minutes / 60).toFixed(2))} h`
}

/** How a task sits against the power, as words, so the conflict colours never carry it alone. */
export function statusText(status: ConflictStatus, outageMinutes: number): string {
  if (status === 'ok') return 'in a power window'
  if (status === 'outage') return 'in an outage'
  return `${outageMinutes} min in an outage`
}

export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
