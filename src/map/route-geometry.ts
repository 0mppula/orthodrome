import type { Airport } from '../lib/airports.ts'
import {
  type LatLon,
  type LonLat,
  angularDistance,
  fromVector,
  greatCirclePoints,
  toVector,
  unwrapLon,
} from '../lib/geo.ts'

/**
 * Map tiles end at 85.05 degrees. Beyond this latitude the globe view draws
 * the route with the custom polar layer instead of a GeoJSON line.
 */
export const POLAR_LATITUDE = 84

const TILE_SIZE = 512
const MAX_ROUTE_ZOOM = 8
/** A single airport keeps a wide view, so the map doesn't dive in and out during editing. */
const SINGLE_AIRPORT_ZOOM = 3

export const maxFitZoom = (airports: Airport[]) =>
  airports.length > 1 ? MAX_ROUTE_ZOOM : SINGLE_AIRPORT_ZOOM

export function routeArcs(airports: Airport[]): LonLat[][] {
  return airports.slice(1).map((to, i) => greatCirclePoints(airports[i], to))
}

/** Splits arcs into the parts that tiles can show and the parts too close to a pole. */
export function splitPolar(arcs: LonLat[][]): { body: LonLat[][]; polar: LonLat[][] } {
  const body: LonLat[][] = []
  const polar: LonLat[][] = []
  for (const arc of arcs) {
    let run: LonLat[] = []
    let runIsPolar: boolean | null = null
    for (let i = 1; i < arc.length; i++) {
      const isPolar = Math.max(Math.abs(arc[i - 1][1]), Math.abs(arc[i][1])) > POLAR_LATITUDE
      if (isPolar !== runIsPolar) {
        run = [arc[i - 1]]
        ;(isPolar ? polar : body).push(run)
        runIsPolar = isPolar
      }
      run.push(arc[i])
    }
  }
  return { body, polar }
}

export type Bounds = [west: number, south: number, east: number, north: number]

/** Bounding box of the whole route. East may exceed 180 for Pacific crossings. */
export function flatBounds(airports: Airport[]): Bounds {
  const lons = [airports[0].lon]
  const lats = [airports[0].lat]
  for (const arc of routeArcs(airports)) {
    // Carry on from where the previous leg ended, which may be past +/-180.
    const shift = unwrapLon(arc[0][0], lons[lons.length - 1]) - arc[0][0]
    for (const [lon, lat] of arc) {
      lons.push(lon + shift)
      lats.push(lat)
    }
  }
  let west = Math.min(...lons)
  let east = Math.max(...lons)
  if (east - west >= 360) {
    west = -180
    east = 180
  }
  const turn = 360 * Math.round((west + east) / 2 / 360)
  const clampLat = (lat: number) => Math.max(-85, Math.min(85, lat))
  return [
    west - turn,
    clampLat(Math.min(...lats)),
    east - turn,
    clampLat(Math.max(...lats)),
  ]
}

/** How far from the centre of the view a point can be and still be clearly on the near side. */
const VISIBLE_ANGLE = (75 * Math.PI) / 180

/** Picks the point to face so that as much of the route as possible is on the near side. */
function globeCenter(airports: Airport[], points: LatLon[]): LatLon {
  const spreadFrom = (center: LatLon) =>
    Math.max(...points.map((point) => angularDistance(center, point)))

  const middle = fromVector(
    points.map(toVector).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]),
  )
  // Straight down over a pole is disorienting, so lean away from it while the route still fits.
  for (let limit = 60; limit <= 85; limit += 5) {
    const center = { lon: middle.lon, lat: Math.max(-limit, Math.min(limit, middle.lat)) }
    if (spreadFrom(center) <= VISIBLE_ANGLE) return center
  }

  // Too long to see at once, such as a trip around the world. Showing airports matters
  // most, then showing as much of the line as possible.
  const countVisible = (center: LatLon, targets: LatLon[]) =>
    targets.filter((target) => angularDistance(center, target) <= VISIBLE_ANGLE).length
  const visibleFrom = (center: LatLon) =>
    countVisible(center, airports) * points.length + countVisible(center, points)
  const candidates = points.filter((_, i) => i % 10 === 0)
  return candidates.reduce((best, next) => (visibleFrom(next) > visibleFrom(best) ? next : best))
}

export interface GlobeCamera {
  center: LonLat
  zoom: number
}

/**
 * Turns the globe to face the middle of the route and sizes it so that the
 * route fits in a circle of the given radius in pixels.
 */
export function globeCamera(airports: Airport[], radiusPx: number): GlobeCamera {
  const arcs = routeArcs(airports)
  const points: LatLon[] =
    arcs.length > 0 ? arcs.flat().map(([lon, lat]) => ({ lon, lat })) : [airports[0]]

  const center = globeCenter(airports, points)
  const spread = Math.max(...points.map((point) => angularDistance(center, point)))
  const globeRadius = radiusPx / Math.sin(Math.min(Math.max(spread, 0.001), Math.PI / 2))
  // MapLibre scales the globe by 1 / cos(latitude) to match the flat map at the centre.
  const worldSize = globeRadius * 2 * Math.PI * Math.cos((center.lat * Math.PI) / 180)
  return {
    center: [center.lon, center.lat],
    zoom: Math.min(maxFitZoom(airports), Math.log2(worldSize / TILE_SIZE)),
  }
}

