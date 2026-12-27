import type { Airport, AirportIndex } from './airports.ts'
import { estimateFlightMinutes, haversineKm, initialBearing } from './geo.ts'

export const ROUTE_PARAM = 'route'

/** One field in the route editor. */
export interface Stop {
  id: number
  /** What the user typed. */
  text: string
  /** Set once the user commits to a value; null while they are still typing. */
  code: string | null
}

export interface ResolvedStop extends Stop {
  airport: Airport | null
  error: string | null
}

export interface Leg {
  from: Airport
  to: Airport
  km: number
  bearing: number
  minutes: number
}

export interface Route {
  /** Every airport that resolved, in order, even when another stop has an error. */
  airports: Airport[]
  /** Empty while any stop has an error, so a partial total is never shown. */
  legs: Leg[]
  km: number
  minutes: number
  hasErrors: boolean
}

/** "?route=BKK-HEL" becomes ["BKK", "HEL"]. */
export function parseRouteParam(search: string): string[] {
  const value = new URLSearchParams(search).get(ROUTE_PARAM) ?? ''
  return value
    .split('-')
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean)
}

/** Returns the query string with the route replaced, keeping any other parameters. */
export function withRouteParam(search: string, codes: string[]): string {
  const params = new URLSearchParams(search)
  if (codes.length > 0) params.set(ROUTE_PARAM, codes.join('-'))
  else params.delete(ROUTE_PARAM)
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Looks up each stop and attaches the error to show under its field, if any. */
export function resolveStops(stops: Stop[], index: AirportIndex): ResolvedStop[] {
  let previous: Airport | null = null
  return stops.map((stop) => {
    if (stop.code === null) return { ...stop, airport: null, error: null }

    const airport = index.find(stop.code) ?? null
    let error: string | null = null
    if (!airport) {
      error = `No airport found for “${stop.text}”. Check the code or pick one from the list.`
    } else if (previous?.iata === airport.iata) {
      error = `${airport.iata} is also the previous stop. Choose a different airport.`
    }
    if (airport) previous = airport
    return { ...stop, airport, error }
  })
}

/** Blank and half-typed stops are skipped, so the rest of the route still shows. */
export function buildRoute(stops: ResolvedStop[]): Route {
  const airports = stops.flatMap((stop) => stop.airport ?? [])
  const hasErrors = stops.some((stop) => stop.error)
  const legs = hasErrors
    ? []
    : airports.slice(1).map((to, i): Leg => {
        const from = airports[i]
        const km = haversineKm(from, to)
        return {
          from,
          to,
          km,
          bearing: initialBearing(from, to),
          minutes: estimateFlightMinutes(km),
        }
      })
  return {
    airports,
    legs,
    km: legs.reduce((sum, leg) => sum + leg.km, 0),
    minutes: legs.reduce((sum, leg) => sum + leg.minutes, 0),
    hasErrors,
  }
}
