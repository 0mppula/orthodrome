import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const MAP_HOST = 'https://tiles.openfreemap.org'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version installs in the background and is used from the next launch. The page never
      // reloads by itself, so nobody loses what they are typing.
      registerType: 'autoUpdate',
      manifest: {
        id: '/',
        name: 'Orthodrome',
        short_name: 'Orthodrome',
        description: 'Great circle distances between airports, on a globe',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#152736',
        theme_color: '#152736',
        categories: ['travel', 'navigation', 'utilities'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // json is the airport data and mjs is the MapLibre worker. The app needs both offline.
        globPatterns: ['**/*.{html,js,mjs,css,json,woff2,svg}'],
        runtimeCaching: [
          {
            // These point to the current tile version, so prefer fresh copies. An outdated copy
            // could also point to tiles that were never cached.
            urlPattern: new RegExp(`^${MAP_HOST}/(styles/[^/]+|planet)$`),
            handler: 'NetworkFirst',
            options: { cacheName: 'map-styles', networkTimeoutSeconds: 4 },
          },
          {
            // Tiles, fonts and sprites have versioned or stable URLs, so they never go stale.
            urlPattern: new RegExp(`^${MAP_HOST}/`),
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-assets',
              expiration: { maxEntries: 200, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
