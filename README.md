# Orthodrome

**Live app: [orthodrome-blush.vercel.app](https://orthodrome-blush.vercel.app)**

Enter two or more airport codes and see the great circle route between them on a globe or a flat map, with the distance in kilometres, miles and nautical miles. An orthodrome is another name for a great circle route: the shortest path between two points on a sphere.

- Search by IATA code, ICAO code, city or airport name
- Routes with several stops, with figures for each leg and the total
- Initial bearing and a rough flight time for each leg
- Shareable links, such as `?route=BKK-HEL` or `?route=LHR-SIN-SYD`
- Light and dark mode
- Countries, borders and capitals on the map, with more capitals as you zoom in
- Installable as an app, and works offline after the first visit with a low-detail map

Everything runs in the browser. There is no backend and there are no API keys.

## Run it

You need Node.js 22.18 or later and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev        # start the development server
pnpm test       # run the unit tests
pnpm lint       # run oxlint
pnpm build      # type-check and build into dist/
pnpm preview    # serve the production build locally
```

## Refresh the airport data

```sh
pnpm data:update
```

This downloads the latest OurAirports data and rewrites `src/data/airports.json`. Run the tests afterwards, then commit the file. The script stops without writing anything if the download looks incomplete.

## Deployment

The app is a static site on Vercel. The Vercel project is connected to this GitHub repository, so a push to `main` deploys to production and a push to any other branch creates a preview. No environment variables are needed.

## How the numbers are calculated

- **Distance** uses the haversine formula on a sphere with a radius of 6371.0088 km. The Earth is slightly flattened, so the true shortest distance can differ by up to about 0.5%.
- **Initial bearing** is the true (not magnetic) heading at departure. It changes along the route.
- **Flight time** is a rough estimate: 850 km/h plus 30 minutes per leg for taxi, climb and descent. It ignores wind.

Actual flown distances differ, because of airways, weather and restricted airspace.

## Credits

- Airport data: [OurAirports](https://ourairports.com/data/), public domain
- Map tiles and styles: [OpenFreeMap](https://openfreemap.org), [© OpenMapTiles](https://www.openmaptiles.org/), data from [OpenStreetMap](https://www.openstreetmap.org/copyright)
- Map rendering: [MapLibre GL JS](https://maplibre.org)
- Typeface: [B612](https://b612-font.com), designed for aircraft cockpit screens
