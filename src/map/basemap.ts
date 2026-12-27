import type { Map as MapLibreMap } from 'maplibre-gl'

export type ColorScheme = 'light' | 'dark'

/** OpenFreeMap needs no API key. Attribution comes with the style and must stay visible. */
export const STYLE_URLS: Record<ColorScheme, string> = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

interface MapPalette {
  /** Fill or background colours by basemap layer id. */
  areas: Record<string, string>
  /** Country and city names, kept quieter than the route's own labels. */
  places: { text: string; halo: string }
  /** Same colour as --route in index.css. */
  route: string
  label: string
  halo: string
}

export const PALETTES: Record<ColorScheme, MapPalette> = {
  light: {
    areas: { background: '#f7f7f2', water: '#cddde6' },
    places: { text: '#506575', halo: '#f7f7f2' },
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
    places: { text: '#a3b6c6', halo: '#101c2a' },
    route: '#ff62b0',
    label: '#f2f6fa',
    halo: '#0b141f',
  },
}

/**
 * The only basemap labels shown, by layer id in either style, with the zoom they appear from.
 * All others are hidden, so that the route stands out.
 */
const LABEL_MIN_ZOOM: Record<string, number> = {
  // Light style
  label_country_1: 0,
  label_country_2: 4,
  label_country_3: 4,
  label_city_capital: 5,
  label_city: 6,
  // Dark style
  place_country_major: 0,
  place_country_minor: 4,
  place_city_large: 5,
  place_city: 6,
}

/** Recolours the basemap so that land and sea are easy to tell apart, and thins out its labels. */
export function applyPalette(map: MapLibreMap, scheme: ColorScheme) {
  const { areas, places } = PALETTES[scheme]
  for (const layer of map.getStyle().layers) {
    const area = areas[layer.id]
    if (area && layer.type === 'background') {
      map.setPaintProperty(layer.id, 'background-color', area)
    } else if (area && layer.type === 'fill') {
      map.setPaintProperty(layer.id, 'fill-color', area)
    } else if (layer.type === 'symbol') {
      const minZoom = LABEL_MIN_ZOOM[layer.id]
      if (minZoom === undefined) {
        map.setLayoutProperty(layer.id, 'visibility', 'none')
        continue
      }
      map.setLayerZoomRange(layer.id, minZoom, layer.maxzoom ?? 24)
      // One name each. The basemap adds the local name on a second line.
      map.setLayoutProperty(layer.id, 'text-field', [
        'coalesce',
        ['get', 'name_en'],
        ['get', 'name:latin'],
        ['get', 'name'],
      ])
      map.setLayoutProperty(layer.id, 'text-font', ['Noto Sans Regular'])
      // The dark style refers to an icon that its sprite doesn't contain.
      map.setLayoutProperty(layer.id, 'icon-image', undefined)
      map.setPaintProperty(layer.id, 'text-color', places.text)
      map.setPaintProperty(layer.id, 'text-halo-color', places.halo)
    }
  }
}
