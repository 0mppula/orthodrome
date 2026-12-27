/**
 * Downloads the public domain OurAirports dataset and writes the compact
 * src/data/airports.json that the app loads. Run with `pnpm data:update`.
 */
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { parse } from 'csv-parse/sync'
import type { AirportData, AirportRow } from '../src/lib/airports.ts'

const SOURCE = 'https://davidmegginson.github.io/ourairports-data'
const OUTPUT = fileURLToPath(new URL('../src/data/airports.json', import.meta.url))

/** Guards against overwriting good data with a truncated download. */
const MIN_AIRPORTS = 8000
const MUST_INCLUDE = ['BKK', 'HEL', 'LHR', 'JFK', 'NRT', 'LAX']

const TYPE_ORDER = ['large_airport', 'medium_airport', 'small_airport', 'seaplane_base', 'heliport']

type CsvRow = Record<string, string>

async function download(file: string): Promise<CsvRow[]> {
  const response = await fetch(`${SOURCE}/${file}`)
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  return parse(await response.text(), { columns: true, bom: true, skip_empty_lines: true })
}

/** Busy airports first. The app uses file order to break ties in search results. */
function importance(row: CsvRow): number {
  const type = TYPE_ORDER.indexOf(row.type)
  const typeRank = type === -1 ? TYPE_ORDER.length : type
  return (row.scheduled_service === 'yes' ? 0 : 100) + typeRank
}

const round = (value: string) => Number(Number(value).toFixed(5))

const [airportRows, countryRows] = await Promise.all([
  download('airports.csv'),
  download('countries.csv'),
])

const countryNames = new Map(countryRows.map((row) => [row.code, row.name]))

const selected = airportRows
  .filter((row) => /^[A-Z0-9]{3}$/.test(row.iata_code) && row.type !== 'closed')
  .sort(
    (a, b) => importance(a) - importance(b) || (a.iata_code < b.iata_code ? -1 : 1),
  )

const seen = new Set<string>()
const airports: AirportRow[] = []
const countries: Record<string, string> = {}

for (const row of selected) {
  const lat = round(row.latitude_deg)
  const lon = round(row.longitude_deg)
  if (seen.has(row.iata_code) || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    console.warn(`Skipping ${row.iata_code} (${row.name}): duplicate code or bad coordinates`)
    continue
  }
  seen.add(row.iata_code)
  countries[row.iso_country] = countryNames.get(row.iso_country) ?? row.iso_country
  airports.push([
    row.iata_code,
    row.icao_code,
    row.name.trim(),
    row.municipality.trim(),
    row.iso_country,
    lat,
    lon,
  ])
}

const missing = MUST_INCLUDE.filter((code) => !seen.has(code))
if (airports.length < MIN_AIRPORTS || missing.length > 0) {
  throw new Error(
    `Refusing to write: ${airports.length} airports, missing ${missing.join(', ') || 'none'}`,
  )
}

const data: AirportData = { countries, airports }
const header = `{"countries":${JSON.stringify(data.countries)},"airports":[\n`
const body = airports.map((row) => JSON.stringify(row)).join(',\n')
await writeFile(OUTPUT, `${header}${body}\n]}\n`)

console.log(`Wrote ${airports.length} airports to ${OUTPUT}`)
