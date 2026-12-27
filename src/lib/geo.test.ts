import { describe, expect, it } from 'vitest'
import {
  EARTH_RADIUS_KM,
  angularDistance,
  estimateFlightMinutes,
  greatCirclePoints,
  haversineKm,
  initialBearing,
  kmToMiles,
  kmToNauticalMiles,
} from './geo.ts'

const BKK = { lat: 13.6811, lon: 100.7473 }
const HEL = { lat: 60.3172, lon: 24.9633 }
const LHR = { lat: 51.4706, lon: -0.4619 }
const JFK = { lat: 40.6398, lon: -73.7789 }
const NRT = { lat: 35.7647, lon: 140.3864 }
const LAX = { lat: 33.9425, lon: -118.4081 }
const SIN = { lat: 1.3502, lon: 103.994 }

describe('haversineKm', () => {
  it('matches known routes', () => {
    expect(Math.abs(haversineKm(BKK, HEL) - 7900)).toBeLessThan(30)
    expect(Math.abs(haversineKm(LHR, JFK) - 5540)).toBeLessThan(10)
  })

  it('is symmetric, and zero for the same point', () => {
    expect(haversineKm(BKK, HEL)).toBeCloseTo(haversineKm(HEL, BKK), 9)
    expect(haversineKm(BKK, BKK)).toBe(0)
  })

  it('takes the short way over the antimeridian', () => {
    const oneDegree = (Math.PI / 180) * EARTH_RADIUS_KM
    expect(haversineKm({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 })).toBeCloseTo(oneDegree, 6)
  })

  it('gives half the circumference for antipodes', () => {
    expect(haversineKm({ lat: 0, lon: 0 }, { lat: 0, lon: 180 })).toBeCloseTo(
      Math.PI * EARTH_RADIUS_KM,
      6,
    )
  })
})

describe('unit conversion', () => {
  it('converts kilometres', () => {
    expect(kmToMiles(1.609344)).toBeCloseTo(1, 12)
    expect(kmToNauticalMiles(1.852)).toBeCloseTo(1, 12)
  })
})

describe('initialBearing', () => {
  it('handles the cardinal directions', () => {
    const origin = { lat: 0, lon: 0 }
    expect(initialBearing(origin, { lat: 10, lon: 0 })).toBeCloseTo(0, 9)
    expect(initialBearing(origin, { lat: 0, lon: 10 })).toBeCloseTo(90, 9)
    expect(initialBearing(origin, { lat: -10, lon: 0 })).toBeCloseTo(180, 9)
    expect(initialBearing(origin, { lat: 0, lon: -10 })).toBeCloseTo(270, 9)
  })

  it('leaves London for New York heading west-northwest', () => {
    expect(initialBearing(LHR, JFK)).toBeCloseTo(288, 0)
  })
})

describe('estimateFlightMinutes', () => {
  it('adds the fixed allowance to cruise time', () => {
    expect(estimateFlightMinutes(0)).toBe(30)
    expect(estimateFlightMinutes(850)).toBe(90)
  })
})

describe('greatCirclePoints', () => {
  it('starts and ends at the airports', () => {
    const points = greatCirclePoints(BKK, HEL)
    expect(points[0]).toEqual([BKK.lon, BKK.lat])
    expect(points.at(-1)![0]).toBeCloseTo(HEL.lon, 9)
    expect(points.at(-1)![1]).toBeCloseTo(HEL.lat, 9)
    expect(points.length).toBeGreaterThan(100)
  })

  it('places points evenly, on the shortest path', () => {
    const points = greatCirclePoints(LHR, JFK, 10).map(([lon, lat]) => ({ lon, lat }))
    const step = haversineKm(LHR, JFK) / 10
    for (let i = 1; i < points.length; i++) {
      expect(haversineKm(points[i - 1], points[i])).toBeCloseTo(step, 6)
    }
  })

  it('has no longitude jumps when crossing the antimeridian, in either direction', () => {
    for (const [from, to] of [
      [NRT, LAX],
      [LAX, NRT],
    ]) {
      const points = greatCirclePoints(from, to)
      for (let i = 1; i < points.length; i++) {
        expect(Math.abs(points[i][0] - points[i - 1][0])).toBeLessThan(5)
      }
      expect(Math.max(...points.map(([lon]) => Math.abs(lon)))).toBeGreaterThan(180)
    }
  })

  it('stays finite and continuous near the pole', () => {
    const points = greatCirclePoints(JFK, SIN)
    expect(Math.max(...points.map(([, lat]) => lat))).toBeGreaterThan(85)
    for (let i = 1; i < points.length; i++) {
      expect(points[i].every(Number.isFinite)).toBe(true)
      expect(Math.abs(points[i][0] - points[i - 1][0])).toBeLessThanOrEqual(180)
    }
  })

  it('goes over the pole for exact antipodes', () => {
    const from = { lat: 0, lon: 0 }
    const to = { lat: 0, lon: 180 }
    const points = greatCirclePoints(from, to, 4)
    expect(points[2][1]).toBeCloseTo(90, 6)
    expect(points[1][1]).toBeCloseTo(45, 6)
    expect(angularDistance(from, to)).toBeCloseTo(Math.PI, 9)
  })

  it('returns a single point when both ends are the same', () => {
    expect(greatCirclePoints(BKK, BKK)).toEqual([[BKK.lon, BKK.lat]])
  })
})
