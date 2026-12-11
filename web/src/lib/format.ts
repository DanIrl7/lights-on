/** 750 → "750 W", 3000 → "3 kW", 2500 → "2.5 kW". */
export function formatWatts(watts: number): string {
  return watts >= 1000 ? `${watts / 1000} kW` : `${watts} W`
}

/** 480 → "8 h", 450 → "7.5 h", 45 → "0.75 h". */
export function formatHours(minutes: number): string {
  return `${Number((minutes / 60).toFixed(2))} h`
}
