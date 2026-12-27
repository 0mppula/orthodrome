import { useReducer } from 'react'
import { type Stop, parseRouteParam } from '@/lib/route'

type Action =
  | { type: 'type'; id: number; text: string }
  | { type: 'commit'; id: number; code: string }
  | { type: 'add' }
  | { type: 'remove'; id: number }
  | { type: 'reverse' }
  | { type: 'load'; codes: string[] }

interface State {
  stops: Stop[]
  nextId: number
  /** The stop just added, so that its field can take focus. */
  addedId: number | null
}

const MIN_STOPS = 2

function fromCodes(codes: string[], firstId = 0): State {
  const stops: Stop[] = codes.map((code, i) => ({ id: firstId + i, text: code, code }))
  while (stops.length < MIN_STOPS) stops.push({ id: firstId + stops.length, text: '', code: null })
  return { stops, nextId: firstId + stops.length, addedId: null }
}

function reducer(state: State, action: Action): State {
  const update = (id: number, change: Partial<Stop>): State => ({
    ...state,
    stops: state.stops.map((stop) => (stop.id === id ? { ...stop, ...change } : stop)),
  })
  switch (action.type) {
    case 'type':
      return update(action.id, { text: action.text, code: null })
    case 'commit':
      return update(action.id, { text: action.code, code: action.code || null })
    case 'add': {
      // New stops go just before the destination.
      const added: Stop = { id: state.nextId, text: '', code: null }
      return {
        stops: [...state.stops.slice(0, -1), added, ...state.stops.slice(-1)],
        nextId: state.nextId + 1,
        addedId: added.id,
      }
    }
    case 'remove':
      if (state.stops.length <= MIN_STOPS) return state
      return { ...state, stops: state.stops.filter((stop) => stop.id !== action.id) }
    case 'reverse':
      return { ...state, stops: [...state.stops].reverse() }
    case 'load':
      return fromCodes(action.codes, state.nextId)
  }
}

/** Editor state, starting from the route in the URL. */
export function useStops() {
  return useReducer(reducer, null, () => fromCodes(parseRouteParam(window.location.search)))
}

export type StopsDispatch = ReturnType<typeof useStops>[1]
