import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection } from 'geojson'
import { type GeoJSONSource, Map as MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { useEffect, useRef, useState } from 'react'
import type { Airport } from '@/lib/airports'
import { type ColorScheme, PALETTES, STYLE_URLS, applyPalette, hideCapitalsNear } from '@/map/basemap'
import { type PolarLayer, createPolarLayer } from '@/map/polar-layer'
import { flatBounds, globeCamera, maxFitZoom, routeArcs, splitPolar } from '@/map/route-geometry'

setWorkerUrl(workerUrl)

export type MapView = 'globe' | 'flat'

interface RouteMapProps {
  /** Airports to mark and label. */
  airports: Airport[]
  /** Whether to join the airports with great circle arcs. */
  showArcs: boolean
  view: MapView
  scheme: ColorScheme
}

const ARCS = 'route-arcs'
const AIRPORTS = 'route-airports'
const POLAR = 'route-polar'
const LINE_WIDTH = 3
const FIT_PADDING = 56

function arcFeatures(arcs: [number, number][][]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: arcs.map((coordinates) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates },
    })),
  }
}

function airportFeatures(airports: Airport[]): FeatureCollection {
  const unique = [...new Map(airports.map((airport) => [airport.iata, airport])).values()]
  return {
    type: 'FeatureCollection',
    features: unique.map(({ iata, city, name, lon, lat }) => ({
      type: 'Feature',
      properties: { iata, place: city || name },
      geometry: { type: 'Point', coordinates: [lon, lat] },
    })),
  }
}

function addRouteLayers(map: MapLibreMap, scheme: ColorScheme): PolarLayer {
  const { route, label, halo } = PALETTES[scheme]
  const firstLabel = map.getStyle().layers.find((layer) => layer.type === 'symbol')?.id
  const polar = createPolarLayer(POLAR, route, LINE_WIDTH)

  map.addSource(ARCS, { type: 'geojson', data: arcFeatures([]) })
  map.addSource(AIRPORTS, { type: 'geojson', data: airportFeatures([]) })
  map.addLayer(
    {
      id: ARCS,
      type: 'line',
      source: ARCS,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': route, 'line-width': LINE_WIDTH },
    },
    firstLabel,
  )
  map.addLayer(polar, firstLabel)
  map.addLayer({
    id: AIRPORTS,
    type: 'circle',
    source: AIRPORTS,
    paint: {
      'circle-radius': 5,
      'circle-color': halo,
      'circle-stroke-color': route,
      'circle-stroke-width': 3,
    },
  })
  map.addLayer({
    id: `${AIRPORTS}-labels`,
    type: 'symbol',
    source: AIRPORTS,
    layout: {
      'text-field': [
        'format',
        ['get', 'iata'],
        { 'font-scale': 1.15, 'text-font': ['literal', ['Noto Sans Bold']] },
        '\n',
        {},
        ['get', 'place'],
        { 'font-scale': 0.85 },
      ],
      'text-font': ['Noto Sans Regular'],
      'text-size': 14,
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
      'text-radial-offset': 0.8,
      'text-justify': 'auto',
      'text-allow-overlap': true,
    },
    paint: { 'text-color': label, 'text-halo-color': halo, 'text-halo-width': 1.75 },
  })
  return polar
}

export default function RouteMap({ airports, showArcs, view, scheme }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const polarRef = useRef<PolarLayer | null>(null)
  /** Stops a window resize from undoing the user's own panning and zooming. */
  const movedByUser = useRef(false)
  /** Counts style loads, because each one drops the route layers. */
  const [styleVersion, setStyleVersion] = useState(0)
  const [failed, setFailed] = useState(false)

  const fit = useRef<(animate: boolean) => void>(() => {})
  useEffect(() => {
    fit.current = (animate) => {
      const map = mapRef.current
      if (!map || airports.length === 0) return
      movedByUser.current = false
      const duration = animate ? 900 : 0
      if (view === 'globe') {
        const { clientWidth, clientHeight } = map.getContainer()
        const radius = Math.max(80, Math.min(clientWidth, clientHeight) / 2 - FIT_PADDING / 2)
        map.easeTo({ ...globeCamera(airports, radius), bearing: 0, pitch: 0, duration })
      } else {
        const [west, south, east, north] = flatBounds(airports)
        map.fitBounds([west, south, east, north], {
          padding: FIT_PADDING,
          maxZoom: maxFitZoom(airports),
          pitch: 0,
          duration,
        })
      }
    }
  })

  useEffect(() => {
    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container: containerRef.current!,
        center: [20, 30],
        zoom: 1.2,
        minZoom: -2,
        attributionControl: { compact: false },
      })
    } catch (error) {
      console.error(error)
      // Whether WebGL works is only known once the map has been created.
      // oxlint-disable-next-line react/set-state-in-effect
      setFailed(true)
      return
    }
    mapRef.current = map
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
    map.on('movestart', (event) => {
      if (event.originalEvent && event.originalEvent.type !== 'resize') movedByUser.current = true
    })
    map.on('resize', () => {
      if (!movedByUser.current) fit.current(false)
    })
    if (import.meta.env.DEV) Object.assign(window, { __map: map })
    return () => {
      map.remove()
      mapRef.current = null
      polarRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const onStyleLoad = () => {
      applyPalette(map, scheme)
      polarRef.current = addRouteLayers(map, scheme)
      setStyleVersion((version) => version + 1)
    }
    map.once('style.load', onStyleLoad)
    map.setStyle(STYLE_URLS[scheme], { diff: false })
    return () => {
      map.off('style.load', onStyleLoad)
    }
  }, [scheme])

  useEffect(() => {
    if (styleVersion === 0) return
    mapRef.current?.setProjection({ type: view === 'globe' ? 'globe' : 'mercator' })
  }, [view, styleVersion])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleVersion === 0) return
    const arcs = showArcs ? routeArcs(airports) : []
    const { body, polar } = splitPolar(arcs)
    const isGlobe = view === 'globe'
    map.getSource<GeoJSONSource>(ARCS)?.setData(arcFeatures(isGlobe ? body : arcs))
    map.getSource<GeoJSONSource>(AIRPORTS)?.setData(airportFeatures(airports))
    polarRef.current?.setLines(isGlobe ? polar : [])
    hideCapitalsNear(map, airports)
  }, [airports, showArcs, view, styleVersion])

  const hasStyle = styleVersion > 0
  useEffect(() => {
    if (hasStyle) fit.current(true)
  }, [airports, view, hasStyle])

  if (failed) {
    return (
      <div className="grid size-full place-items-center p-8 text-center text-sm text-muted-foreground">
        The map needs WebGL, which isn’t available in this browser. Distances still work.
      </div>
    )
  }
  return <div ref={containerRef} className="size-full" />
}
