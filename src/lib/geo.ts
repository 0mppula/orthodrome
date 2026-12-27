/** Great circle maths on a sphere. Pure functions; angles in degrees, distances in km. */

export const EARTH_RADIUS_KM = 6371.0088
export const KM_PER_MILE = 1.609344
export const KM_PER_NAUTICAL_MILE = 1.852

/** Assumptions behind the rough flight time estimate. */
export const CRUISE_SPEED_KMH = 850
export const FLIGHT_OVERHEAD_MINUTES = 30

export interface LatLon {
  lat: number
  lon: number
}

/** GeoJSON order: [longitude, latitude]. */
export type LonLat = [lon: number, lat: number]

export type Vec3 = [x: number, y: number, z: number]

const toRad = (degrees: number) => (degrees * Math.PI) / 180
const toDeg = (radians: number) => (radians * 180) / Math.PI

/** Central angle between two points, in radians (haversine). */
export function angularDistance(a: LatLon, b: LatLon): number {
  const sinLat = Math.sin(toRad(b.lat - a.lat) / 2)
  const sinLon = Math.sin(toRad(b.lon - a.lon) / 2)
  const h = sinLat ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon ** 2
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function haversineKm(a: LatLon, b: LatLon): number {
  return EARTH_RADIUS_KM * angularDistance(a, b)
}

export const kmToMiles = (km: number) => km / KM_PER_MILE
export const kmToNauticalMiles = (km: number) => km / KM_PER_NAUTICAL_MILE

/** Initial true bearing from a to b, in the range [0, 360). */
export function initialBearing(a: LatLon, b: LatLon): number {
  const latA = toRad(a.lat)
  const latB = toRad(b.lat)
  const deltaLon = toRad(b.lon - a.lon)
  const y = Math.sin(deltaLon) * Math.cos(latB)
  const x = Math.cos(latA) * Math.sin(latB) - Math.sin(latA) * Math.cos(latB) * Math.cos(deltaLon)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** Rough block time: constant cruise speed plus a fixed taxi, climb and descent allowance. */
export function estimateFlightMinutes(km: number): number {
  return (km / CRUISE_SPEED_KMH) * 60 + FLIGHT_OVERHEAD_MINUTES
}

export function toVector({ lat, lon }: LatLon): Vec3 {
  const cosLat = Math.cos(toRad(lat))
  return [cosLat * Math.cos(toRad(lon)), cosLat * Math.sin(toRad(lon)), Math.sin(toRad(lat))]
}

export function fromVector([x, y, z]: Vec3): LatLon {
  return { lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lon: toDeg(Math.atan2(y, x)) }
}

/** Shifts lon by whole turns so that it is within 180 degrees of reference. */
export function unwrapLon(lon: number, reference: number): number {
  return lon - 360 * Math.round((lon - reference) / 360)
}

/** One segment per 50 km or so, which looks smooth at every zoom the app fits to. */
function defaultSegments(angle: number): number {
  return Math.max(64, Math.ceil((angle * EARTH_RADIUS_KM) / 50))
}

/**
 * Evenly spaced points along the great circle from a to b, both ends included.
 *
 * Longitudes are continuous: a route over the antimeridian runs past +/-180
 * instead of jumping to the other side, so the line can be drawn in one piece.
 */
export function greatCirclePoints(a: LatLon, b: LatLon, segments?: number): LonLat[] {
  const angle = angularDistance(a, b)
  if (angle === 0) return [[a.lon, a.lat]]

  const start = toVector(a)
  const end = toVector(b)

  // Unit vector perpendicular to start, in the plane of the route.
  const dot = start[0] * end[0] + start[1] * end[1] + start[2] * end[2]
  let tangent = end.map((value, i) => value - dot * start[i]) as Vec3
  let length = Math.hypot(...tangent)
  if (length < 1e-9 && angle > 1) {
    // Antipodal points have no unique great circle, so go over the north pole.
    const lat = toRad(a.lat)
    const lon = toRad(a.lon)
    tangent = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)]
    length = 1
  }

  const count = segments ?? defaultSegments(angle)
  const points: LonLat[] = [[a.lon, a.lat]]
  for (let i = 1; i <= count; i++) {
    const t = (angle * i) / count
    const point =
      i === count
        ? b
        : fromVector(
            start.map(
              (value, axis) => value * Math.cos(t) + (tangent[axis] / length) * Math.sin(t),
            ) as Vec3,
          )
    points.push([unwrapLon(point.lon, points[i - 1][0]), point.lat])
  }
  return points
}
