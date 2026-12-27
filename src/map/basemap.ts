import type { ExpressionSpecification, LayerSpecification, Map as MapLibreMap } from 'maplibre-gl'
import type { LatLon } from '@/lib/geo'

export type ColorScheme = 'light' | 'dark'

/** OpenFreeMap needs no API key. Attribution comes with the style and must stay visible. */
export const STYLE_URLS: Record<ColorScheme, string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

interface MapPalette {
  /** Fill or background colours by basemap layer id. */
  areas: Record<string, string>
  /** Country borders. */
  border: string
  /** Country and city names, kept quieter than the route's own labels. */
  places: { country: string; city: string; halo: string }
  /** Same colour as --route in index.css. */
  route: string
  label: string
  halo: string
}

export const PALETTES: Record<ColorScheme, MapPalette> = {
  light: {
    areas: { background: '#f7f7f2', water: '#cddde6' },
    border: '#a9b4bb',
    places: { country: '#6b7e8c', city: '#3d5262', halo: '#f7f7f2' },
    route: '#c4127a',
    label: '#152736',
    halo: '#ffffff',
  },
  dark: {
    areas: {
      background: '#24364a',
      water: '#101c2a',
      landcover_ice_shelf: '#34495e',
      landcover_glacier: '#34495e',
      landcover_wood: '#21384a',
      landuse_park: '#21384a',
      landuse_residential: '#2b3f54',
      building: '#30465c',
    },
    border: '#506a82',
    places: { country: '#8fa5b8', city: '#c3d1dd', halo: '#101c2a' },
    route: '#ff62b0',
    label: '#f2f6fa',
    halo: '#0b141f',
  },
}

/** Country borders in either style. Regional borders keep the style's own faint colour. */
const BORDER_LAYERS = [
  // Light style
  'boundary_2',
  'boundary_disputed',
  // Dark style
  'boundary_country_z0-4',
  'boundary_country_z5-',
]

/** One name each, in English where there is one. */
const NAME: ExpressionSpecification = [
  'coalesce',
  ['get', 'name_en'],
  ['get', 'name:latin'],
  ['get', 'name'],
]
const IS_CAPITAL: ExpressionSpecification = ['==', ['get', 'capital'], 2]
const CAPITALS = 'place-capitals'
const CAPITAL_DOT = 'capital-dot'
/** In metres, far enough to cover airports well outside their city. */
const CAPITAL_CLEARANCE_M = 80_000
const PLACES = { source: 'openmaptiles', 'source-layer': 'place' } as const

/**
 * The only place labels shown, the same in both styles. Where labels collide, later layers win,
 * and within a layer the places that the tiles rank as more important do.
 */
function placeLayers({ places }: MapPalette): LayerSpecification[] {
  const { country, city, halo } = places
  return [
    {
      ...PLACES,
      id: 'place-cities',
      type: 'symbol',
      minzoom: 6,
      filter: ['all', ['==', ['get', 'class'], 'city'], ['!', IS_CAPITAL]],
      layout: {
        'text-field': NAME,
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-max-width': 8,
        'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': city, 'text-halo-color': halo, 'text-halo-width': 1.25 },
    },
    {
      ...PLACES,
      id: 'place-countries',
      type: 'symbol',
      maxzoom: 9,
      filter: [
        'all',
        ['==', ['get', 'class'], 'country'],
        // The smallest countries wait for zoom 3, to leave room for capitals.
        ['<=', ['get', 'rank'], ['step', ['zoom'], 2, 3, 99]],
      ],
      layout: {
        'text-field': NAME,
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1, 10, 6, 15],
        'text-transform': 'uppercase',
        'text-letter-spacing': 0.08,
        'text-max-width': 7,
        // Lets the name move aside for a capital in the middle of the country. Only up or down:
        // sideways, the names of small countries end up on their neighbours.
        'text-variable-anchor': ['center', 'top', 'bottom'],
        'text-radial-offset': 1,
        'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': country, 'text-halo-color': halo, 'text-halo-width': 1.25 },
    },
    {
      ...PLACES,
      id: CAPITALS,
      type: 'symbol',
      filter: IS_CAPITAL,
      layout: {
        'icon-image': CAPITAL_DOT,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 2, 0.6, 6, 1],
        'icon-padding': 0,
        'text-field': NAME,
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 6, 14],
        'text-max-width': 8,
        'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
        'text-radial-offset': 0.5,
        'text-justify': 'auto',
        'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': city, 'text-halo-color': halo, 'text-halo-width': 1.25 },
    },
  ]
}

/** A dot drawn at twice its size, for sharp edges on high-density screens. */
function capitalDot({ places }: MapPalette): ImageData {
  const size = 16
  const context = new OffscreenCanvas(size, size).getContext('2d')!
  context.arc(size / 2, size / 2, 6, 0, 2 * Math.PI)
  context.fillStyle = places.city
  context.strokeStyle = places.halo
  context.lineWidth = 2
  context.fill()
  context.stroke()
  return context.getImageData(0, 0, size, size)
}

/**
 * Hides capitals beside the route's airports, whose own labels already name the city. Closer in,
 * the city and its airport are far enough apart to show both.
 */
export function hideCapitalsNear(map: MapLibreMap, points: LatLon[]) {
  const clear: ExpressionSpecification[] = points.map(({ lat, lon }) => [
    '>',
    ['distance', { type: 'Point', coordinates: [lon, lat] }],
    CAPITAL_CLEARANCE_M,
  ])
  map.setFilter(CAPITALS, [
    'all',
    IS_CAPITAL,
    ['any', ['>=', ['zoom'], 7], ['all', ...clear]],
  ])
}

/**
 * Recolours the basemap so that land, sea and countries are easy to tell apart, and replaces its
 * labels with countries and cities only, so that the route stands out.
 */
export function applyPalette(map: MapLibreMap, scheme: ColorScheme) {
  const palette = PALETTES[scheme]
  for (const layer of map.getStyle().layers) {
    const area = palette.areas[layer.id]
    if (area && layer.type === 'background') {
      map.setPaintProperty(layer.id, 'background-color', area)
    } else if (area && layer.type === 'fill') {
      map.setPaintProperty(layer.id, 'fill-color', area)
    } else if (BORDER_LAYERS.includes(layer.id)) {
      map.setPaintProperty(layer.id, 'line-color', palette.border)
    } else if (layer.type === 'symbol') {
      map.setLayoutProperty(layer.id, 'visibility', 'none')
    }
  }
  map.addImage(CAPITAL_DOT, capitalDot(palette), { pixelRatio: 2 })
  for (const layer of placeLayers(palette)) map.addLayer(layer)
}
