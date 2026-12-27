import { Globe, Map as MapIcon } from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { ModeToggle } from '@/components/mode-toggle'
import { RouteEditor } from '@/components/route-editor'
import type { MapView } from '@/components/route-map'
import { RouteSummary } from '@/components/route-summary'
import { useTheme } from '@/components/theme-provider'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useAirports } from '@/hooks/use-airports'
import { useStops } from '@/hooks/use-stops'
import { buildRoute, resolveStops, withRouteParam } from '@/lib/route'

const RouteMap = lazy(() => import('@/components/route-map'))

const EXAMPLES = [
  ['BKK', 'HEL'],
  ['NRT', 'LAX'],
  ['LHR', 'SIN', 'SYD'],
]

const VIEW_ITEM =
  'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary'

export default function App() {
  const [data, retry] = useAirports()
  const [{ stops, addedId }, dispatch] = useStops()
  const [view, setView] = useState<MapView>('globe')
  const { resolvedTheme } = useTheme()

  const index = data.status === 'ready' ? data.index : null
  const resolved = useMemo(() => (index ? resolveStops(stops, index) : []), [stops, index])
  const route = useMemo(() => buildRoute(resolved), [resolved])

  // Typing changes the stops but not the airports, so keep the map's input stable meanwhile.
  const airportsKey = route.airports.map((airport) => airport.iata).join('-')
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const airports = useMemo(() => route.airports, [airportsKey])

  useEffect(() => {
    // Leave a broken link in the address bar until its route has been corrected.
    if (!index || route.hasErrors) return
    const { pathname, search, hash } = window.location
    const next = withRouteParam(search, airportsKey ? airportsKey.split('-') : [])
    if (next !== search) window.history.replaceState(null, '', pathname + next + hash)
  }, [index, route.hasErrors, airportsKey])

  const isEmpty = stops.every((stop) => !stop.text)

  return (
    <div className="flex min-h-dvh flex-col-reverse md:h-dvh md:flex-row">
      <div className="flex flex-1 flex-col gap-6 p-5 md:w-96 md:flex-none md:overflow-y-auto md:border-r">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">Orthodrome</h1>
            <p className="text-sm text-muted-foreground">Great circle distances between airports</p>
          </div>
          <ModeToggle />
        </header>

        <main className="flex flex-col gap-6">
          {data.status === 'loading' && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading airports…
            </p>
          )}
          {data.status === 'error' && (
            <Alert variant="destructive">
              <AlertTitle>Airports didn’t load</AlertTitle>
              <AlertDescription>Check your connection, then try again.</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={retry}>
                  Try again
                </Button>
              </AlertAction>
            </Alert>
          )}
          {index && (
            <RouteEditor stops={resolved} addedId={addedId} index={index} dispatch={dispatch} />
          )}
          {index && isEmpty && (
            <section aria-label="Examples" className="flex flex-col items-start gap-1">
              <h2 className="text-sm text-muted-foreground">Or start from an example</h2>
              {EXAMPLES.map((codes) => (
                <Button
                  key={codes.join('-')}
                  variant="link"
                  className="px-0 font-mono text-route"
                  onClick={() => dispatch({ type: 'load', codes })}
                >
                  {codes.join(' – ')}
                </Button>
              ))}
            </section>
          )}
          {route.legs.length > 0 && <RouteSummary route={route} />}
        </main>

        <footer className="mt-auto text-xs text-muted-foreground">
          Airport data from{' '}
          <a className="underline underline-offset-2" href="https://ourairports.com/data/">
            OurAirports
          </a>
          , public domain.
        </footer>
      </div>

      <section
        aria-label="Map"
        className="relative h-[52dvh] shrink-0 bg-space md:h-auto md:flex-1 md:shrink"
      >
        <Suspense>
          <RouteMap
            airports={airports}
            showArcs={!route.hasErrors}
            view={view}
            scheme={resolvedTheme}
          />
        </Suspense>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={0}
          value={view}
          onValueChange={(value) => value && setView(value as MapView)}
          aria-label="Map view"
          className="absolute top-2.5 left-2.5 bg-background shadow-sm"
        >
          <ToggleGroupItem value="globe" className={VIEW_ITEM}>
            <Globe /> Globe
          </ToggleGroupItem>
          <ToggleGroupItem value="flat" className={VIEW_ITEM}>
            <MapIcon /> Flat
          </ToggleGroupItem>
        </ToggleGroup>
      </section>
    </div>
  )
}
