import { describe, it, expect } from 'vitest'
import { dueForecast } from './vocabStats.js'

const TODAY = '2026-07-07'

function word(overrides = {}) {
  return { stage: 0, dueDate: TODAY, lapses: 0, reviewCount: 0, ...overrides }
}

describe('dueForecast', () => {
  it('buckets overdue and today-due words together as "today"', () => {
    const words = [word({ dueDate: '2026-07-01' }), word({ dueDate: TODAY })]
    expect(dueForecast(words, TODAY)).toEqual({ dueToday: 2, dueTomorrow: 0, dueThisWeek: 0 })
  })

  it('buckets exactly-tomorrow separately from the rest of the week', () => {
    const words = [word({ dueDate: '2026-07-08' }), word({ dueDate: '2026-07-10' }), word({ dueDate: '2026-07-14' })]
    expect(dueForecast(words, TODAY)).toEqual({ dueToday: 0, dueTomorrow: 1, dueThisWeek: 2 })
  })

  it('ignores words due more than 7 days out and words with no dueDate', () => {
    const words = [word({ dueDate: '2026-07-15' }), word({ dueDate: null }), {}]
    expect(dueForecast(words, TODAY)).toEqual({ dueToday: 0, dueTomorrow: 0, dueThisWeek: 0 })
  })
})
