/** Minutes since midnight as "HH:MM": 360 → "06:00", 1440 → "24:00". */
export function formatMinutes(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/**
 * "06:00", "6:00", "06h00" or "06.00" → minutes since midnight. "24:00" is the end of the day (1440).
 * Returns null for anything else.
 */
export function parseTime(text: string): number | null {
  const match = /^(\d{1,2})[:h.](\d{2})$/.exec(text.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes > 0)) return null
  return hours * 60 + minutes
}
