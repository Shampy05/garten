import { describe, it, expect } from 'vitest'
import { languageShares, weekdayRhythm, niceMax } from './almanac.js'

const e = (languageId, date, minutes) => ({ languageId, date, hours: 0, minutes })

describe('languageShares', () => {
  it('sums minutes per language, largest first, with shares', () => {
    const out = languageShares([e('de', '2026-12-01', 30), e('fr', '2026-12-01', 10), e('de', '2026-12-02', 20)])
    expect(out.map((s) => s.languageId)).toEqual(['de', 'fr'])
    expect(out[0].minutes).toBe(50)
    expect(out[0].share).toBeCloseTo(50 / 60)
  })
  it('ignores zero-minute entries', () => {
    expect(languageShares([e('de', '2026-12-01', 0)])).toEqual([])
  })
})

describe('weekdayRhythm', () => {
  it('averages over every occurrence of the weekday in range', () => {
    // 2026-12-07 is a Monday; range covers two Mondays.
    const out = weekdayRhythm([e('de', '2026-12-07', 60)], '2026-12-07', '2026-12-20')
    expect(out[0].label).toBe('Mon')
    expect(out[0].occurrences).toBe(2)
    expect(out[0].avg).toBe(30)
    expect(out[0].activeDays).toBe(1)
    expect(out[1].avg).toBe(0)
  })
  it('splits each weekday by language in the given order', () => {
    const out = weekdayRhythm(
      [e('fr', '2026-12-07', 20), e('de', '2026-12-07', 40)],
      '2026-12-07', '2026-12-13', ['de', 'fr'],
    )
    expect(out[0].byLang).toEqual([{ languageId: 'de', avg: 40 }, { languageId: 'fr', avg: 20 }])
  })
  it('skips entries outside the range', () => {
    const out = weekdayRhythm([e('de', '2026-11-30', 60)], '2026-12-07', '2026-12-13')
    expect(out[0].total).toBe(0)
  })
})

describe('helpers', () => {
  it('niceMax rounds up to a friendly axis maximum', () => {
    expect(niceMax(0)).toBe(1)
    expect(niceMax(37)).toBe(50)
    expect(niceMax(120)).toBe(200)
    expect(niceMax(2.2)).toBe(2.5)
  })
})
