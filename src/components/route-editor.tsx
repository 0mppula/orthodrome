import { ArrowDownUp, Plus } from 'lucide-react'
import { useRef } from 'react'
import { AirportField } from '@/components/airport-field'
import { Button } from '@/components/ui/button'
import type { StopsDispatch } from '@/hooks/use-stops'
import type { AirportIndex } from '@/lib/airports'
import type { ResolvedStop } from '@/lib/route'

interface RouteEditorProps {
  stops: ResolvedStop[]
  addedId: number | null
  index: AirportIndex
  dispatch: StopsDispatch
}

function stopLabel(position: number, count: number): string {
  if (position === 0) return 'From'
  if (position === count - 1) return 'To'
  return count === 3 ? 'Stop' : `Stop ${position}`
}

export function RouteEditor({ stops, addedId, index, dispatch }: RouteEditorProps) {
  const addButton = useRef<HTMLButtonElement>(null)
  const isMultiLeg = stops.length > 2

  return (
    <section aria-label="Route" className="flex flex-col gap-3">
      {stops.map((stop, position) => (
        <AirportField
          key={stop.id}
          label={stopLabel(position, stops.length)}
          stop={stop}
          index={index}
          autoFocus={stop.id === addedId}
          onType={(text) => dispatch({ type: 'type', id: stop.id, text })}
          onCommit={(code) => dispatch({ type: 'commit', id: stop.id, code })}
          onRemove={
            isMultiLeg
              ? () => {
                  dispatch({ type: 'remove', id: stop.id })
                  addButton.current?.focus()
                }
              : undefined
          }
        />
      ))}
      <div className="flex gap-2">
        <Button variant="outline" size="lg" onClick={() => dispatch({ type: 'reverse' })}>
          <ArrowDownUp data-icon="inline-start" />
          {isMultiLeg ? 'Reverse' : 'Swap'}
        </Button>
        <Button
          ref={addButton}
          variant="outline"
          size="lg"
          onClick={() => dispatch({ type: 'add' })}
        >
          <Plus data-icon="inline-start" />
          Add stop
        </Button>
      </div>
    </section>
  )
}
