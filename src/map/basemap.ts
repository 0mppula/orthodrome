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
  /** Overrides the basemap's own label colours. */
  places?: { text: string; halo: string }
  /** Same colour as --route in index.css. */
  route: string
  label: string
  halo: string
}

export const PALETTES: Record<ColorScheme, MapPalette> = {
  light: {
    areas: { background: '#f7f7f2', water: '#cddde6' },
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

/** Recolours the basemap so that land and sea are easy to tell apart at world scale. */
export function applyPalette(map: MapLibreMap, scheme: ColorScheme) {
  const { areas, places } = PALETTES[scheme]
  for (const layer of map.getStyle().layers) {
    const area = areas[layer.id]
    if (area && layer.type === 'background') {
      map.setPaintProperty(layer.id, 'background-color', area)
    } else if (area && layer.type === 'fill') {
      map.setPaintProperty(layer.id, 'fill-color', area)
    } else if (layer.type === 'symbol') {
      if (places) {
        map.setPaintProperty(layer.id, 'text-color', places.text)
        map.setPaintProperty(layer.id, 'text-halo-color', places.halo)
      }
      // The dark style refers to an icon that its sprite doesn't contain.
      if (JSON.stringify(layer.layout?.['icon-image'])?.includes('circle-11')) {
        map.setLayoutProperty(layer.id, 'icon-image', undefined)
      }
    }
  }
}
