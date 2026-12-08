import { describe, it, expect } from 'vitest'
import { buildSandJar, jarPixels, jarGeometry, JAR_SIZE } from './sandJar.js'

const languages = [
  { id: 'de', name: 'German', color: '#3b63e0' },
  { id: 'cy', name: 'Cymraeg', color: '#7c3aed' },
]
let n = 0
const e = (languageId, date, minutes, extra = {}) => ({ id: `e${++n}`, languageId, date, hours: 0, minutes, ...extra })
// November 2026: 30 days, so a 7h weekly goal is a 30h period goal.
const NOV = { start: '2026-11-01', end: '2026-11-30' }
const H = jarGeometry(JAR_SIZE).innerHeight

describe('buildSandJar', () => {
  it('pours sessions oldest first, regardless of input order', () => {
    const jar = buildSandJar({
      entries: [e('de', '2026-11-20', 30), e('cy', '2026-11-02', 30), e('de', '2026-11-10', 30)],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    expect(jar.layers.map((l) => l.date)).toEqual(['2026-11-02', '2026-11-10', '2026-11-20'])
    expect(jar.layers[0].h0).toBe(0)
    for (let i = 1; i < jar.layers.length; i++) expect(jar.layers[i].h0).toBeCloseTo(jar.layers[i - 1].h1)
    // Canvas rows grow downward: newer layers sit higher (smaller y).
    expect(jar.layers[2].y1).toBeLessThan(jar.layers[0].y1)
  })

  it('orders same-day sessions by creation time', () => {
    const jar = buildSandJar({
      entries: [
        e('de', '2026-11-05', 30, { createdAt: '2026-11-05T20:00:00Z' }),
        e('cy', '2026-11-05', 30, { createdAt: '2026-11-05T08:00:00Z' }),
      ],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    expect(jar.layers.map((l) => l.languageId)).toEqual(['cy', 'de'])
  })

  it('makes layer thickness proportional to minutes', () => {
    const jar = buildSandJar({
      entries: [e('de', '2026-11-01', 30), e('cy', '2026-11-02', 90), e('de', '2026-11-03', 60)],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    const t = jar.layers.map((l) => l.h1 - l.h0)
    expect(t[1] / t[0]).toBeCloseTo(3)
    expect(t[2] / t[0]).toBeCloseTo(2)
  })

  it('puts the rim at the weekly goal × days / 7', () => {
    const jar = buildSandJar({ entries: [e('de', '2026-11-01', 900)], languages, range: NOV, weeklyGoalHours: 7 })
    expect(jar.goalHours).toBeCloseTo(30)
    expect(jar.days).toBe(30)
    // 15h of a 30h goal fills the jar halfway to the rim.
    expect(jar.layers[0].h1).toBeCloseTo(H / 2)
    expect(jar.rimLevel).toBe(H)
    expect(jar.pct).toBeCloseTo(0.5)
    expect(jar.overflow).toBeNull()
  })

  it('heaps sand above the rim when over the goal', () => {
    const jar = buildSandJar({
      entries: [e('de', '2026-11-01', 1500), e('cy', '2026-11-02', 300)],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    expect(jar.pct).toBeCloseTo(1)
    const over = buildSandJar({
      entries: [e('de', '2026-11-01', 1500), e('cy', '2026-11-02', 360)],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    expect(over.overflow.minutes).toBe(60)
    expect(over.overflow.peak).toBeGreaterThan(0)
    expect(over.layers[1].mound).toBe(true)
    expect(over.topLevel).toBeGreaterThan(H)
    expect(over.topLevel).toBeLessThanOrEqual(H + over.geometry.headroom)
  })

  it('squeezes a huge overflow into the headroom', () => {
    const jar = buildSandJar({ entries: [e('de', '2026-11-01', 6000)], languages, range: NOV, weeklyGoalHours: 7 })
    expect(jar.overflow.squeezed).toBe(true)
    expect(jar.topLevel).toBeCloseTo(H + jar.geometry.headroom)
  })

  it('without a goal, sizes the jar to the total and reports no percentage', () => {
    const jar = buildSandJar({ entries: [e('de', '2026-11-01', 60), e('de', '2026-11-03', 60)], languages, range: NOV, weeklyGoalHours: null })
    expect(jar.goalHours).toBeNull()
    expect(jar.pct).toBeNull()
    expect(jar.overflow).toBeNull()
    expect(jar.topLevel).toBeLessThan(H)
    expect(jar.topLevel).toBeGreaterThan(H * 0.85)
  })

  it('handles an empty period', () => {
    const jar = buildSandJar({ entries: [], languages, range: NOV, weeklyGoalHours: 5 })
    expect(jar.layers).toEqual([])
    expect(jar.dustLines).toEqual([])
    expect(jar.totalHours).toBe(0)
    expect(jar.pct).toBe(0)
    expect(jar.topLevel).toBe(0)
    expect(jar.topLanguageId).toBeNull()
    expect(() => jarPixels(jar)).not.toThrow()
  })

  it('ignores zero-minute sessions and sessions outside the range', () => {
    const jar = buildSandJar({
      entries: [e('de', '2026-11-01', 0), e('de', '2026-10-31', 60), e('de', '2026-11-02', 30)],
      languages, range: NOV, weeklyGoalHours: 7,
    })
    expect(jar.layers).toHaveLength(1)
    expect(jar.totalMinutes).toBe(30)
  })

  it('is deterministic', () => {
    const entries = [e('de', '2026-11-01', 45), e('cy', '2026-11-04', 30), e('de', '2026-11-04', 80)]
    const a = buildSandJar({ entries, languages, range: NOV, weeklyGoalHours: 5 })
    const b = buildSandJar({ entries: entries.slice().reverse(), languages, range: NOV, weeklyGoalHours: 5 })
    expect(b).toEqual(a)
    expect(jarPixels(b)).toEqual(jarPixels(a))
    // The wobble comes from the entry id, not from chance.
    const other = buildSandJar({ entries: entries.map((x) => ({ ...x, id: x.id + 'x' })), languages, range: NOV, weeklyGoalHours: 5 })
    expect(other.layers[0].wobble).not.toEqual(a.layers[0].wobble)
  })

  it('leaves a dust line where days went by without practice', () => {
    const jar = buildSandJar({
      entries: [e('de', '2026-11-01', 30), e('de', '2026-11-02', 30), e('cy', '2026-11-06', 30), e('de', '2026-11-06', 30)],
      languages, range: NOV, weeklyGoalHours: 5,
    })
    expect(jar.dustLines).toHaveLength(1)
    expect(jar.dustLines[0].gapDays).toBe(3)
    expect(jar.dustLines[0].index).toBe(1)
    expect(jar.dustLines[0].h).toBeCloseTo(jar.layers[2].h0)
  })

  it('marks today’s pace only while the period is under way', () => {
    const entries = [e('de', '2026-11-01', 30)]
    const mid = buildSandJar({ entries, languages, range: NOV, weeklyGoalHours: 7, today: '2026-11-15' })
    expect(mid.paceLevel).toBeCloseTo(H / 2)
    expect(buildSandJar({ entries, languages, range: NOV, weeklyGoalHours: 7, today: '2026-12-08' }).paceLevel).toBeNull()
  })
})

describe('jarPixels', () => {
  const jar = buildSandJar({
    entries: [e('de', '2026-11-01', 600), e('cy', '2026-11-03', 300)],
    languages, range: NOV, weeklyGoalHours: 7,
  })
  const g = jar.geometry

  it('returns a full grid of hex colours or null', () => {
    const rows = jarPixels(jar)
    expect(rows).toHaveLength(g.height)
    for (const r of rows) {
      expect(r).toHaveLength(g.width)
      for (const c of r) expect(c === null || /^#[0-9a-f]{6}$/.test(c)).toBe(true)
    }
  })

  it('draws sand only up to the pour level', () => {
    const empty = jarPixels(jar, { level: 0 })
    const mid = g.floorY - 3
    expect(empty[mid][Math.floor(g.cx) + 4]).not.toBe(jarPixels(jar)[mid][Math.floor(g.cx) + 4])
  })

  it('fades other languages while one is active', () => {
    const x = Math.floor(g.cx) + 4
    const y = g.floorY - 3 // deep in the German layer
    expect(jarPixels(jar, { active: 'cy' })[y][x]).not.toBe(jarPixels(jar)[y][x])
    expect(jarPixels(jar, { active: 'de' })[y][x]).toBe(jarPixels(jar)[y][x])
  })
})
