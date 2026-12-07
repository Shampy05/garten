import { describe, it, expect } from 'vitest'
import { activeMinutesByLanguage, estimateMinutes, MAX_GAP_SECONDS, FIRST_CARD_SECONDS } from './reviewTime.js'

const T0 = 1_000_000
const s = (n) => n * 1000

describe('activeMinutesByLanguage', () => {
  it('returns nothing for no events', () => {
    expect(activeMinutesByLanguage([])).toEqual([])
    expect(activeMinutesByLanguage(undefined)).toEqual([])
  })

  it('credits each card with the time since the previous event', () => {
    // 12 cards, 10s apart, starting 10s after the round opened → 120s = 2m
    const events = Array.from({ length: 12 }, (_, i) => ({ languageId: 'es', at: T0 + s(10 * (i + 1)) }))
    expect(activeMinutesByLanguage(events, T0)).toEqual([{ languageId: 'es', minutes: 2 }])
  })

  it('caps idle gaps so a long pause does not count', () => {
    const events = [
      { languageId: 'es', at: T0 + s(30) },
      { languageId: 'es', at: T0 + s(30) + s(60 * 30) }, // 30 minutes away from the phone
      { languageId: 'es', at: T0 + s(30) + s(60 * 30) + s(30) },
    ]
    // 30 + 60 (capped) + 30 = 120s
    expect(activeMinutesByLanguage(events, T0)).toEqual([{ languageId: 'es', minutes: 2 }])
    expect(MAX_GAP_SECONDS).toBe(60)
  })

  it('splits time by the language of the card just graded, busiest first', () => {
    const events = [
      { languageId: 'de', at: T0 + s(60) },
      { languageId: 'es', at: T0 + s(120) },
      { languageId: 'es', at: T0 + s(180) },
    ]
    expect(activeMinutesByLanguage(events, T0)).toEqual([
      { languageId: 'es', minutes: 2 },
      { languageId: 'de', minutes: 1 },
    ])
  })

  it('drops a language whose share rounds below a minute', () => {
    const events = [
      { languageId: 'es', at: T0 + s(10) },
      { languageId: 'es', at: T0 + s(20) },
    ]
    expect(activeMinutesByLanguage(events, T0)).toEqual([])
  })

  it('falls back to a fixed first-card credit without a valid start time', () => {
    const events = [
      { languageId: 'es', at: T0 },
      { languageId: 'es', at: T0 + s(60) },
    ]
    // FIRST_CARD_SECONDS + 60 = 75s → 1m
    expect(FIRST_CARD_SECONDS).toBe(15)
    expect(activeMinutesByLanguage(events)).toEqual([{ languageId: 'es', minutes: 1 }])
    // A start time after the first event is ignored the same way.
    expect(activeMinutesByLanguage(events, T0 + s(5))).toEqual([{ languageId: 'es', minutes: 1 }])
  })

  it('sorts events by time and skips malformed ones', () => {
    const events = [
      { languageId: 'es', at: T0 + s(120) },
      null,
      { languageId: 'es', at: T0 + s(60) },
      { at: T0 + s(90) },
      { languageId: 'es', at: Number.NaN },
    ]
    expect(activeMinutesByLanguage(events, T0)).toEqual([{ languageId: 'es', minutes: 2 }])
  })
})

describe('estimateMinutes', () => {
  it('is zero for no cards and at least a minute otherwise', () => {
    expect(estimateMinutes(0)).toBe(0)
    expect(estimateMinutes(1)).toBe(1)
    expect(estimateMinutes(10)).toBe(2)
  })
})
