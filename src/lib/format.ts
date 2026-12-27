const wholeNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 0 })

export const formatNumber = (value: number) => wholeNumber.format(value)

/** Rounded to five minutes, because the estimate is no more precise than that. */
export function formatDuration(minutes: number): string {
  const rounded = Math.round(minutes / 5) * 5
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

export function formatBearing(degrees: number): string {
  const rounded = Math.round(degrees) % 360
  return `${String(rounded).padStart(3, '0')}° ${COMPASS[Math.round(degrees / 45) % 8]}`
}
