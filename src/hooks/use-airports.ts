import { useCallback, useEffect, useState } from 'react'
import dataUrl from '@/data/airports.json?url'
import { type AirportData, type AirportIndex, createAirportIndex } from '@/lib/airports'

export type AirportsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; index: AirportIndex }

/** Loads the airport data after first paint, as a separate file from the app code. */
export function useAirports(): [AirportsState, retry: () => void] {
  const [state, setState] = useState<AirportsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch(dataUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return response.json() as Promise<AirportData>
      })
      .then((data) => setState({ status: 'ready', index: createAirportIndex(data) }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        console.error('Could not load airport data', error)
        setState({ status: 'error' })
      })
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  return [state, retry]
}
