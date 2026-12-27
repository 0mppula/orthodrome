import { describe, expect, it } from 'vitest'
import data from '../data/airports.json' with { type: 'json' }
import { type AirportData, createAirportIndex, normalize } from './airports.ts'

const index = createAirportIndex(data as unknown as AirportData)
const codes = (query: string) => index.search(query).map((airport) => airport.iata)

describe('find', () => {
  it('accepts IATA and ICAO codes in any case', () => {
    expect(index.find('bkk')?.name).toBe('Suvarnabhumi Airport')
    expect(index.find(' EFHK ')?.iata).toBe('HEL')
    expect(index.find('HEL')?.country).toBe('Finland')
  })

  it('returns undefined for unknown codes', () => {
    expect(index.find('QQQ')).toBeUndefined()
    expect(index.find('')).toBeUndefined()
  })
})

describe('search', () => {
  it('ranks exact code matches first', () => {
    expect(codes('HEL')[0]).toBe('HEL')
    expect(codes('egll')[0]).toBe('LHR')
    expect(codes('ber')[0]).toBe('BER')
  })

  it('finds airports by city, busiest first', () => {
    expect(codes('london').slice(0, 5)).toContain('LHR')
    expect(codes('helsinki')[0]).toBe('HEL')
    expect(codes('sydney')[0]).toBe('SYD')
    expect(codes('bangkok')).toEqual(expect.arrayContaining(['BKK', 'DMK']))
  })

  it('finds airports by name and by several words', () => {
    expect(codes('suvarnabhumi')[0]).toBe('BKK')
    expect(codes('london heathrow')[0]).toBe('LHR')
  })

  it('ignores accents and limits the number of results', () => {
    expect(codes('zürich')[0]).toBe('ZRH')
    expect(index.search('a', 5)).toHaveLength(5)
  })

  it('returns nothing for blank or nonsense queries', () => {
    expect(codes('  ')).toEqual([])
    expect(codes('xqzzy')).toEqual([])
  })
})

describe('normalize', () => {
  it('folds accents, case and punctuation', () => {
    expect(normalize(' Málaga–Costa del Sol ')).toBe('malaga costa del sol')
    expect(normalize('Tromsø')).toBe('tromso')
  })
})

describe('generated data', () => {
  it('has unique codes and valid coordinates', () => {
    const rows = (data as unknown as AirportData).airports
    expect(new Set(rows.map((row) => row[0])).size).toBe(rows.length)
    for (const [, , , , , lat, lon] of rows) {
      expect(Math.abs(lat)).toBeLessThanOrEqual(90)
      expect(Math.abs(lon)).toBeLessThanOrEqual(180)
    }
  })
})
