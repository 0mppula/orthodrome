import { Trash2 } from 'lucide-react'
import { useId, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from '@/components/ui/combobox'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { type Airport, type AirportIndex, airportLabel } from '@/lib/airports'
import type { ResolvedStop } from '@/lib/route'

interface AirportFieldProps {
  label: string
  stop: ResolvedStop
  index: AirportIndex
  autoFocus?: boolean
  onType: (text: string) => void
  onCommit: (code: string) => void
  onRemove?: () => void
}

export function AirportField({
  label,
  stop,
  index,
  autoFocus,
  onType,
  onCommit,
  onRemove,
}: AirportFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const { airport, error } = stop
  const text = airport ? airportLabel(airport) : stop.text
  const results = useMemo(
    () => index.search(airport ? airport.iata : stop.text),
    [index, airport, stop.text],
  )

  return (
    <Field data-invalid={Boolean(error)} className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-1">
        <Combobox<Airport>
          items={results}
          filter={null}
          value={airport}
          onValueChange={(next) => next && onCommit(next.iata)}
          inputValue={text}
          onInputValueChange={(next, details) => {
            // Other reasons are the component syncing the text by itself, which we do from state.
            if (details.reason === 'input-change') onType(next)
            if (details.reason === 'clear-press') onCommit('')
          }}
          itemToStringLabel={airportLabel}
          isItemEqualToValue={(a, b) => a.iata === b.iata}
          autoHighlight
        >
          <ComboboxInput
            id={id}
            className="h-10 flex-1"
            placeholder="Code, city or airport"
            showTrigger={false}
            showClear={Boolean(text)}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            onFocus={(event) => event.currentTarget.select()}
            // Typing replaces a chosen airport, even when the field already had focus.
            onClick={(event) => airport && event.currentTarget.select()}
            onBlur={() => {
              // Leaving the field accepts a full code, or explains why it isn't one.
              if (stop.code === null && stop.text.trim()) onCommit(stop.text.trim().toUpperCase())
            }}
          />
          <ComboboxContent>
            <ComboboxEmpty className="px-3">
              {stop.text.trim() ? 'No matching airports' : 'Type a code, city or airport name'}
            </ComboboxEmpty>
            <ComboboxList>
              {(item: Airport) => (
                <ComboboxItem key={item.iata} value={item} className="gap-3 py-1.5">
                  <span className="w-9 shrink-0 font-mono font-bold">{item.iata}</span>
                  <span className="min-w-0">
                    <span className="block truncate">{item.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[item.city, item.country].filter(Boolean).join(', ')}
                    </span>
                  </span>
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        {onRemove && (
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={`Remove ${label}${airport ? `, ${airport.iata}` : ''}`}
            onClick={onRemove}
          >
            <Trash2 />
          </Button>
        )}
      </div>
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}
