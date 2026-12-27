import type { StyleSpecification } from 'maplibre-gl'
import { STYLE_URLS } from '@/map/basemap'

/** Whole-world tiles for zoom 0 and 1. MapLibre stretches them where closer tiles are missing. */
const WORLD_TILES = ['0/0/0', '1/0/0', '1/1/0', '1/0/1', '1/1/1']
const FONTS = ['Noto Sans Regular', 'Noto Sans Bold']
/** Basic Latin and Latin Extended, enough for airport and city names. */
const GLYPH_RANGES = ['0-255', '256-511']

async function controlledByServiceWorker() {
  // Never resolves in development, where there is no service worker.
  await navigator.serviceWorker.ready
  if (navigator.serviceWorker.controller) return
  await new Promise((resolve) =>
    navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }),
  )
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return response.json() as Promise<T>
}

/**
 * Fetches a low-detail world map in both themes, so that the service worker caches it.
 * The first visit needs this because its map loads before the service worker is in control.
 * Later visits need it when the tile version has changed. Otherwise it only reads the cache.
 */
export async function cacheWorldMap() {
  if (!('serviceWorker' in navigator)) return
  await controlledByServiceWorker()

  const styles = await Promise.all(
    Object.values(STYLE_URLS).map((url) => fetchJson<StyleSpecification>(url)),
  )
  const urls = new Set<string>()
  for (const { sources, sprite, glyphs } of styles) {
    for (const source of Object.values(sources)) {
      if (source.type !== 'vector' && source.type !== 'raster') continue
      const { tiles } = source.url ? await fetchJson<{ tiles: string[] }>(source.url) : source
      for (const tile of WORLD_TILES) {
        const [z, x, y] = tile.split('/')
        if (tiles) urls.add(tiles[0].replace('{z}', z).replace('{x}', x).replace('{y}', y))
      }
    }
    if (typeof sprite === 'string') {
      const scale = window.devicePixelRatio > 1 ? '@2x' : ''
      urls.add(`${sprite}${scale}.json`).add(`${sprite}${scale}.png`)
    }
    for (const font of glyphs ? FONTS : []) {
      for (const range of GLYPH_RANGES) {
        urls.add(
          glyphs!.replace('{fontstack}', encodeURIComponent(font)).replace('{range}', range),
        )
      }
    }
  }
  await Promise.allSettled([...urls].map((url) => fetch(url)))
}
