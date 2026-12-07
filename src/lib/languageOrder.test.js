import { describe, it, expect } from 'vitest'
import { languagesByActivity } from './languageOrder.js'

const L = (id) => ({ id })
const e = (languageId, date, minutes) => ({ languageId, date, hours: 0, minutes })
const now = new Date('2026-12-07T12:00:00')

describe('languagesByActivity', () => {
  it('puts the most recently active languages first', () => {
    const out = languagesByActivity([L('bn'), L('fr'), L('de')], [e('de', '2026-12-05', 60), e('fr', '2026-12-01', 20), e('bn', '2026-06-01', 600)], now)
    expect(out.map((l) => l.id)).toEqual(['de', 'fr', 'bn'])
  })
  it('falls back to lifetime minutes, then the original order', () => {
    const out = languagesByActivity([L('a'), L('b'), L('c')], [e('c', '2025-01-01', 30)], now)
    expect(out.map((l) => l.id)).toEqual(['c', 'a', 'b'])
  })
})
