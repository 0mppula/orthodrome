import type { LatLon } from './geo.ts'

export type AirportRow = [
  iata: string,
  icao: string,
  name: string,
  city: string,
  countryCode: string,
  lat: number,
  lon: number,
]

/** Shape of src/data/airports.json. Rows are sorted with the busiest airports first. */
export interface AirportData {
  countries: Record<string, string>
  airports: AirportRow[]
}

export interface Airport extends LatLon {
  iata: string
  /** Empty when the airport has no ICAO code. */
  icao: string
  name: string
  city: string
  country: string
}

interface SearchEntry {
  airport: Airport
  city: string
  text: string
}

export interface AirportIndex {
  /** Finds an airport by its exact IATA or ICAO code, in any case. */
  find(code: string): Airport | undefined
  search(query: string, limit?: number): Airport[]
}

/** Lower case without accents, so that "zurich" finds "Zürich". */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Lower is better; null means no match. */
function rank({ airport, city, text }: SearchEntry, query: string, words: string[]): number | null {
  const iata = airport.iata.toLowerCase()
  const icao = airport.icao.toLowerCase()
  if (iata === query) return 0
  if (icao === query) return 1
  // Whole words, because some cities have an addition, such as "Helsinki (Vantaa)".
  if (`${city} `.startsWith(`${query} `)) return 2
  if (iata.startsWith(query) || city.startsWith(query)) return 3
  if (words.every((word) => ` ${text}`.includes(` ${word}`))) return 4
  if (query.length >= 2 && icao.startsWith(query)) return 5
  if (query.length >= 3 && words.every((word) => text.includes(word))) return 6
  return null
}

export function createAirportIndex(data: AirportData): AirportIndex {
  const byCode = new Map<string, Airport>()
  const entries = data.airports.map(([iata, icao, name, city, countryCode, lat, lon]) => {
    const country = data.countries[countryCode] ?? countryCode
    const airport: Airport = { iata, icao, name, city, country, lat, lon }
    byCode.set(iata, airport)
    if (icao) byCode.set(icao, airport)
    return { airport, city: normalize(city), text: normalize(`${city} ${name}`) }
  })

  return {
    find: (code) => byCode.get(code.trim().toUpperCase()),
    search(input, limit = 8) {
      const query = normalize(input)
      if (!query) return []
      const words = query.split(' ')
      const matches: { airport: Airport; rank: number }[] = []
      for (const entry of entries) {
        const entryRank = rank(entry, query, words)
        if (entryRank !== null) matches.push({ airport: entry.airport, rank: entryRank })
      }
      // Array sort is stable, so equal ranks keep the busiest-first file order.
      return matches
        .sort((a, b) => a.rank - b.rank)
        .slice(0, limit)
        .map((match) => match.airport)
    },
  }
}

/** Text shown in a field once an airport has been chosen. */
export const airportLabel = (airport: Airport) =>
  `${airport.iata} · ${airport.city || airport.name}`
