import { describe, it, expect } from 'vitest'
import {
  reviewWord,
  isDue,
  dueWords,
  countDue,
  vocabGrowthStage,
  daysUntilDue,
  intervalProgress,
  SRS_INTERVALS,
  MAX_STAGE,
} from './srs.js'

const TODAY = '2026-07-07'

function word(overrides = {}) {
  return { stage: 0, dueDate: TODAY, lapses: 0, reviewCount: 0, ...overrides }
}

describe('reviewWord', () => {
  it('walks the full ladder with good grades', () => {
    let w = word()
    const expected = ['2026-07-08', '2026-07-10', '2026-07-14', '2026-07-21', '2026-08-06', '2026-10-05']
    for (let s = 1; s <= MAX_STAGE; s++) {
      const next = reviewWord(w, 'good', TODAY)
      expect(next.stage).toBe(s)
      expect(next.dueDate).toBe(expected[s - 1])
      w = { ...w, ...next }
    }
  })

  it('easy jumps two stages, capped at the top', () => {
    expect(reviewWord(word({ stage: 1 }), 'easy', TODAY).stage).toBe(3)
    expect(reviewWord(word({ stage: MAX_STAGE - 1 }), 'easy', TODAY).stage).toBe(MAX_STAGE)
    expect(reviewWord(word({ stage: MAX_STAGE }), 'good', TODAY).stage).toBe(MAX_STAGE)
  })

  it('again drops two stages, counts a lapse, and stays due today', () => {
    const fromTop = reviewWord(word({ stage: 6, lapses: 1 }), 'again', TODAY)
    expect(fromTop.stage).toBe(4)
    expect(fromTop.lapses).toBe(2)
    // Regression: dueDate must be today regardless of the landing stage —
    // a word dropping to stage 4 must NOT ride out stage 4's 14-day
    // interval, or "Again" barely differs from "Good" for advanced words.
    expect(fromTop.dueDate).toBe(TODAY)

    const fromBottom = reviewWord(word({ stage: 0 }), 'again', TODAY)
    expect(fromBottom.stage).toBe(0)
    expect(fromBottom.dueDate).toBe(TODAY) // recycles within the session
    expect(fromBottom.lapses).toBe(1)

    const fromMiddle = reviewWord(word({ stage: 3 }), 'again', TODAY)
    expect(fromMiddle.stage).toBe(1)
    expect(fromMiddle.dueDate).toBe(TODAY)
  })

  it('stamps review bookkeeping', () => {
    const next = reviewWord(word({ reviewCount: 4 }), 'good', TODAY)
    expect(next.reviewCount).toBe(5)
    expect(next.lastReviewedAt).toBe(TODAY)
  })

  it('crosses month boundaries correctly', () => {
    // stage 3 → 4 is a 14-day interval: Jun 25 + 14 = Jul 9.
    expect(reviewWord(word({ stage: 3 }), 'good', '2026-06-25').dueDate).toBe('2026-07-09')
  })
})

describe('isDue / countDue / dueWords', () => {
  it('due means dueDate on or before today', () => {
    expect(isDue(word({ dueDate: '2026-07-01' }), TODAY)).toBe(true)
    expect(isDue(word({ dueDate: TODAY }), TODAY)).toBe(true)
    expect(isDue(word({ dueDate: '2026-07-08' }), TODAY)).toBe(false)
    expect(isDue({}, TODAY)).toBe(false)
  })

  it('counts only due words', () => {
    const words = [word(), word({ dueDate: '2026-08-01' }), word({ dueDate: '2026-06-01' })]
    expect(countDue(words, TODAY)).toBe(2)
  })

  it('orders a session most-overdue first, then shakiest stage', () => {
    const words = [
      word({ id: 'today-high', dueDate: TODAY, stage: 5 }),
      word({ id: 'today-low', dueDate: TODAY, stage: 1 }),
      word({ id: 'overdue', dueDate: '2026-06-20', stage: 6 }),
      word({ id: 'future', dueDate: '2026-09-01' }),
    ]
    expect(dueWords(words, TODAY).map((w) => w.id)).toEqual(['overdue', 'today-low', 'today-high'])
  })
})

describe('vocabGrowthStage', () => {
  it('maps SRS stages onto the growth arc', () => {
    expect(vocabGrowthStage(word({ stage: 0 }))).toBe('seed')
    expect(vocabGrowthStage(word({ stage: 1 }))).toBe('seed')
    expect(vocabGrowthStage(word({ stage: 2 }))).toBe('sprout')
    expect(vocabGrowthStage(word({ stage: 3 }))).toBe('sprout')
    expect(vocabGrowthStage(word({ stage: 4 }))).toBe('bloom')
    expect(vocabGrowthStage(word({ stage: 5 }))).toBe('bloom')
    expect(vocabGrowthStage(word({ stage: 6 }))).toBe('flourish')
  })
})

describe('daysUntilDue', () => {
  it('returns null when there is no dueDate', () => {
    expect(daysUntilDue({}, TODAY)).toBeNull()
  })

  it('returns a positive count for a future due date', () => {
    expect(daysUntilDue(word({ dueDate: '2026-07-21' }), TODAY)).toBe(14)
  })

  it('returns zero or negative for today/overdue', () => {
    expect(daysUntilDue(word({ dueDate: TODAY }), TODAY)).toBe(0)
    expect(daysUntilDue(word({ dueDate: '2026-07-01' }), TODAY)).toBe(-6)
  })
})

describe('intervalProgress', () => {
  it('returns null without a lastReviewedAt or dueDate', () => {
    expect(intervalProgress(word({ lastReviewedAt: null, dueDate: '2026-07-14' }), TODAY)).toBeNull()
    expect(intervalProgress(word({ lastReviewedAt: '2026-07-01', dueDate: null }), TODAY)).toBeNull()
  })

  it('computes position within the span from last review to due date', () => {
    // 2026-07-01 -> 2026-07-15 is a 14-day span; today (07-07) is 6 days in.
    const w = word({ lastReviewedAt: '2026-07-01', dueDate: '2026-07-15' })
    expect(intervalProgress(w, TODAY)).toBeCloseTo((6 / 14) * 100)
  })

  it('clamps to 0 and 100 at the span edges', () => {
    const notStarted = word({ lastReviewedAt: TODAY, dueDate: '2026-07-15' })
    expect(intervalProgress(notStarted, TODAY)).toBe(0)
    const overdueSpan = word({ lastReviewedAt: '2026-06-01', dueDate: '2026-07-01' })
    expect(intervalProgress(overdueSpan, TODAY)).toBe(100)
  })

  it('treats a same-day span (right after an again) as fully elapsed', () => {
    const w = word({ lastReviewedAt: TODAY, dueDate: TODAY })
    expect(intervalProgress(w, TODAY)).toBe(100)
  })
})

describe('SRS_INTERVALS invariants', () => {
  it('is monotonically increasing from a same-day stage 0', () => {
    expect(SRS_INTERVALS[0]).toBe(0)
    for (let i = 1; i < SRS_INTERVALS.length; i++) {
      expect(SRS_INTERVALS[i]).toBeGreaterThan(SRS_INTERVALS[i - 1])
    }
  })
})
