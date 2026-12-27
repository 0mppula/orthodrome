import { describe, expect, it } from 'vitest'
import type { Airport } from '../lib/airports.ts'
import { angularDistance } from '../lib/geo.ts'
import { POLAR_LATITUDE, flatBounds, globeCamera, routeArcs, splitPolar } from './route-geometry.ts'

const airport = (iata: string, lat: number, lon: number): Airport => ({
  iata,
  lat,
  lon,
  icao: '',
  name: iata,
  city: iata,
  country: '',
})
const NRT = airport('NRT', 35.76, 140.39)
const LAX = airport('LAX', 33.94, -118.41)
const JFK = airport('JFK', 40.64, -73.78)
const LHR = airport('LHR', 51.47, -0.46)
const SIN = airport('SIN', 1.36, 103.99)

describe('flatBounds', () => {
  it('spans the Pacific for NRT-LAX rather than the rest of the world', () => {
    for (const route of [
      [NRT, LAX],
      [LAX, NRT],
    ]) {
      const [west, , east] = flatBounds(route)
      expect(east - west).toBeCloseTo(101.2, 1)
      expect(Math.abs((east + west) / 2)).toBeLessThanOrEqual(180)
    }
  })

  it('shows the whole world for a trip around it', () => {
    const [west, , east] = flatBounds([LHR, SIN, LAX, LHR])
    expect(east - west).toBe(360)
  })

  it('keeps latitudes inside the map for polar routes', () => {
    expect(flatBounds([JFK, SIN])[3]).toBe(85)
  })
})

describe('splitPolar', () => {
  it('leaves ordinary routes whole', () => {
    const { body, polar } = splitPolar(routeArcs([NRT, LAX]))
    expect(body).toHaveLength(1)
    expect(polar).toHaveLength(0)
  })

  it('splits a polar route into three parts that share end points', () => {
    const { body, polar } = splitPolar(routeArcs([JFK, SIN]))
    expect(body).toHaveLength(2)
    expect(polar).toHaveLength(1)
    expect(body[0].at(-1)).toEqual(polar[0][0])
    expect(polar[0].at(-1)).toEqual(body[1][0])
    for (const [, lat] of body.flat()) expect(lat).toBeLessThanOrEqual(POLAR_LATITUDE)
  })
})

describe('globeCamera', () => {
  it('faces the middle of the route', () => {
    const { center } = globeCamera([NRT, LAX], 300)
    expect(Math.abs(center[0])).toBeGreaterThan(160)
    expect(center[1]).toBeGreaterThan(35)
  })

  it('keeps both ends of a polar route on the near side', () => {
    const { center } = globeCamera([JFK, SIN], 300)
    for (const { lat, lon } of [JFK, SIN]) {
      const angle = angularDistance({ lon: center[0], lat: center[1] }, { lat, lon })
      expect((angle * 180) / Math.PI).toBeLessThanOrEqual(75)
    }
  })

  it('shows as many airports as it can when the route is too long to fit', () => {
    const route = [LHR, SIN, airport('SYD', -33.95, 151.18)]
    const { center } = globeCamera(route, 300)
    const visible = route.filter(
      ({ lat, lon }) => angularDistance({ lon: center[0], lat: center[1] }, { lat, lon }) < 1.31,
    )
    expect(visible).toHaveLength(2)
  })

  it('zooms in more for shorter routes, but keeps a single airport in context', () => {
    const long = globeCamera([NRT, LAX], 300).zoom
    const short = globeCamera([NRT, airport('HND', 35.55, 139.78)], 300).zoom
    expect(short).toBeGreaterThan(long)
    expect(globeCamera([NRT], 300).zoom).toBe(3)
  })
})
