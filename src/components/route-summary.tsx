import { ArrowRight, ArrowUp } from 'lucide-react'
import { CopyLinkButton } from '@/components/copy-link-button'
import { Separator } from '@/components/ui/separator'
import { formatBearing, formatDuration, formatNumber } from '@/lib/format'
import {
  CRUISE_SPEED_KMH,
  FLIGHT_OVERHEAD_MINUTES,
  kmToMiles,
  kmToNauticalMiles,
} from '@/lib/geo'
import type { Leg, Route } from '@/lib/route'

function OtherUnits({ km }: { km: number }) {
  return (
    <>
      {formatNumber(kmToMiles(km))} mi · {formatNumber(kmToNauticalMiles(km))} nm
    </>
  )
}

function Bearing({ degrees }: { degrees: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <ArrowUp
        aria-hidden
        className="size-4 text-route"
        style={{ transform: `rotate(${degrees}deg)` }}
      />
      {formatBearing(degrees)}
    </span>
  )
}

function LegFacts({ leg }: { leg: Leg }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 text-sm">
      <dt className="text-muted-foreground">Initial bearing</dt>
      <dt className="text-muted-foreground">Rough flight time</dt>
      <dd>
        <Bearing degrees={leg.bearing} />
      </dd>
      <dd>about {formatDuration(leg.minutes)}</dd>
    </dl>
  )
}

function LegItem({ leg }: { leg: Leg }) {
  return (
    <li className="flex flex-col gap-2 border-t py-4">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="flex items-center gap-1.5 font-mono font-bold">
          {leg.from.iata}
          <ArrowRight className="size-4 text-muted-foreground" aria-label="to" />
          {leg.to.iata}
        </h3>
        <p className="font-bold">{formatNumber(leg.km)} km</p>
      </div>
      <p className="-mt-2 text-right text-sm text-muted-foreground">
        <OtherUnits km={leg.km} />
      </p>
      <LegFacts leg={leg} />
    </li>
  )
}

export function RouteSummary({ route }: { route: Route }) {
  const { legs, km, minutes } = route
  const isMultiLeg = legs.length > 1

  return (
    <section aria-label="Result" className="flex flex-col gap-4">
      <Separator />
      <div>
        <h2 className="text-sm text-muted-foreground">
          {isMultiLeg ? `Total distance, ${legs.length} legs` : 'Great circle distance'}
        </h2>
        <p className="text-4xl font-bold tracking-tight">
          {formatNumber(km)} <span className="text-2xl">km</span>
        </p>
        <p className="mt-1 text-muted-foreground">
          <OtherUnits km={km} />
        </p>
      </div>

      {isMultiLeg ? (
        <>
          <p className="text-sm">
            <span className="text-muted-foreground">Rough time in the air: </span>
            about {formatDuration(minutes)}
          </p>
          <ol className="flex flex-col border-b">
            {legs.map((leg, i) => (
              <LegItem key={i} leg={leg} />
            ))}
          </ol>
        </>
      ) : (
        <LegFacts leg={legs[0]} />
      )}

      <CopyLinkButton />

      <p className="text-xs leading-relaxed text-muted-foreground">
        This is the shortest path over the Earth’s surface. Actual flown distances differ, because
        of airways, weather and restricted airspace. Flight time is a rough estimate that assumes{' '}
        {CRUISE_SPEED_KMH} km/h plus {FLIGHT_OVERHEAD_MINUTES} minutes per leg for taxi, climb and
        descent{isMultiLeg ? ', without time on the ground between legs' : ''}.
      </p>
    </section>
  )
}
