import { describe, expect, it } from 'vitest'
import { createAirportIndex } from './airports.ts'
import { formatBearing, formatDuration } from './format.ts'
import { type Stop, buildRoute, parseRouteParam, resolveStops, withRouteParam } from './route.ts'

const index = createAirportIndex({
  countries: { TH: 'Thailand', FI: 'Finland', GB: 'United Kingdom' },
  airports: [
    ['BKK', 'VTBS', 'Suvarnabhumi Airport', 'Bangkok', 'TH', 13.6811, 100.7473],
    ['HEL', 'EFHK', 'Helsinki Vantaa Airport', 'Helsinki', 'FI', 60.3172, 24.9633],
    ['LHR', 'EGLL', 'London Heathrow Airport', 'London', 'GB', 51.4706, -0.4619],
  ],
})

const committed = (...codes: string[]): Stop[] =>
  codes.map((code, id) => ({ id, text: code, code }))
const routeOf = (stops: Stop[]) => buildRoute(resolveStops(stops, index))

describe('route parameter', () => {
  it('parses codes, ignoring case and blanks', () => {
    expect(parseRouteParam('?route=bkk-HEL')).toEqual(['BKK', 'HEL'])
    expect(parseRouteParam('?route=BKK--HEL-')).toEqual(['BKK', 'HEL'])
    expect(parseRouteParam('')).toEqual([])
  })

  it('writes the route and keeps other parameters', () => {
    expect(withRouteParam('', ['BKK', 'HEL'])).toBe('?route=BKK-HEL')
    expect(withRouteParam('?a=1&route=X', ['BKK'])).toBe('?a=1&route=BKK')
    expect(withRouteParam('?route=BKK', [])).toBe('')
  })
})

describe('resolveStops', () => {
  it('reports unknown codes', () => {
    const [stop] = resolveStops(committed('QQQ'), index)
    expect(stop.airport).toBeNull()
    expect(stop.error).toContain('QQQ')
  })

  it('reports identical consecutive airports, even across a blank stop or ICAO code', () => {
    const stops = committed('BKK', '', 'VTBS')
    stops[1].code = null
    expect(resolveStops(stops, index).map((stop) => Boolean(stop.error))).toEqual([
      false,
      false,
      true,
    ])
  })

  it('allows returning to an earlier airport', () => {
    expect(resolveStops(committed('BKK', 'HEL', 'BKK'), index).some((s) => s.error)).toBe(false)
  })
})

describe('buildRoute', () => {
  it('sums the legs', () => {
    const route = routeOf(committed('BKK', 'HEL', 'LHR'))
    expect(route.legs).toHaveLength(2)
    expect(route.km).toBeCloseTo(route.legs[0].km + route.legs[1].km, 9)
    expect(route.minutes).toBeCloseTo(route.legs[0].minutes + route.legs[1].minutes, 9)
  })

  it('gives no legs while a stop has an error', () => {
    const route = routeOf(committed('BKK', 'QQQ', 'HEL'))
    expect(route.hasErrors).toBe(true)
    expect(route.legs).toEqual([])
    expect(route.airports.map((airport) => airport.iata)).toEqual(['BKK', 'HEL'])
  })
})

describe('formatting', () => {
  it('formats durations to five minutes', () => {
    expect(formatDuration(42)).toBe('40 min')
    expect(formatDuration(119)).toBe('2 h')
    expect(formatDuration(587.6)).toBe('9 h 50 min')
  })

  it('formats bearings', () => {
    expect(formatBearing(4.4)).toBe('004° N')
    expect(formatBearing(359.8)).toBe('000° N')
    expect(formatBearing(226)).toBe('226° SW')
  })
})
