import { describe, it, expect } from 'vitest'
import { buildPlotScene, stageProgress, rowBottom, plantCells, readStackTier, PLOT, PLANT_SLOT } from './plotScene.js'
import { swapMarkers, hexToRgb, MARKERS } from './spriteAtlas.js'
import { STAGE_HOURS } from './avatar.js'
import { ITEM_ART, mapPixels } from './plotArt.js'

describe('reading stack', () => {
  const stackOf = (s) => s.ops.find((o) => o.id === 'readstack')

  it('tiers by finished-book count', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 20].map(readStackTier)).toEqual([0, 1, 2, 2, 3, 3, 4, 4])
  })

  it('is absent with no finished books, present in the language colour with some', () => {
    const now = at('2026-07-01')
    expect(stackOf(buildPlotScene({ language: lang('fr'), now }))).toBeUndefined()
    const s = stackOf(buildPlotScene({ language: lang('fr', '#123456'), booksFinished: 3, now }))
    expect(s).toMatchObject({ kind: 'item', key: 'item_readstack2', tint: '#123456', row: 1, col: 7, books: 3 })
    expect(s.y + s.h).toBe(rowBottom(1))
  })

  it('yields its cell to placed decorations and never lands on the plant', () => {
    const items = [
      { id: 'a', itemKey: 'rock', languageId: 'fr', x: 7, y: 1 },
      { id: 'b', itemKey: 'bench', languageId: 'fr', x: 1, y: 1 }, // covers 1–2
    ]
    const s = stackOf(buildPlotScene({ language: lang('fr'), items, booksFinished: 1, now: at('2026-07-01') }))
    expect({ x: s.col, y: s.row }).toEqual({ x: 8, y: 1 })
    expect(plantCells()).not.toContainEqual({ x: s.col, y: s.row })
  })

  it('has art for every tier, with tint markers resolved', () => {
    for (let t = 1; t <= 4; t++) {
      const rows = ITEM_ART['readstack' + t]
      expect(rows).toHaveLength(t * 3)
      const px = mapPixels(rows, 16, { L: '#111111', D: '#222222', E: '#333333' })
      expect(px.some(([, , c]) => c === '#111111')).toBe(true)
    }
  })
})

const lang = (id, color = '#2563eb') => ({ id, name: id.toUpperCase(), color, types: ['reading'] })
const entry = (languageId, date, hours = 1, minutes = 0) => ({ languageId, date, hours, minutes })
const at = (iso, hour = 12) => new Date(`${iso}T${String(hour).padStart(2, '0')}:00:00`)

describe('stageProgress', () => {
  it('reports hours to the next stage and the fraction within the band', () => {
    const p = stageProgress(5)
    expect(p).toMatchObject({ stage: 'seedling', next: 'sprout', hoursToNext: 5 })
    expect(p.fraction).toBeCloseTo(0.5)
  })
  it('uses the stage floor for later bands', () => {
    const p = stageProgress(30) // sprout: 10 → 50
    expect(p).toMatchObject({ stage: 'sprout', next: 'bloom', hoursToNext: 20 })
    expect(p.fraction).toBeCloseTo(0.5)
  })
  it('is complete at flourish', () => {
    expect(stageProgress(STAGE_HOURS.flourish + 1)).toMatchObject({ stage: 'flourish', next: null, fraction: 1 })
  })
})

describe('buildPlotScene', () => {
  it('renders an empty plot with no language', () => {
    const s = buildPlotScene({ now: at('2026-07-01') })
    expect(s.plant).toBeNull()
    expect(s.ops).toEqual([])
    expect(s.meta).toBeNull()
    expect(s.w).toBe(PLOT.w)
  })

  it('picks sky band and season from the injected clock', () => {
    expect(buildPlotScene({ now: at('2026-07-01', 12) })).toMatchObject({ band: 'day', season: 'summer' })
    expect(buildPlotScene({ now: at('2026-12-07', 23) })).toMatchObject({ band: 'night', season: 'winter' })
  })

  it('grows the plant from this language\'s logged hours only', () => {
    const s = buildPlotScene({
      language: lang('fr'),
      entries: [entry('fr', '2026-07-01', 12), entry('de', '2026-07-01', 100)],
      now: at('2026-07-01'),
    })
    expect(s.plant.stage).toBe('sprout')
    expect(s.plant.key).toBe('plant_sprout')
    expect(s.meta.hours).toBeCloseTo(12)
    expect(s.plant.color).toBe('#2563eb')
  })

  it('stands the plant on the middle row in its reserved slot', () => {
    const s = buildPlotScene({ language: lang('fr'), now: at('2026-07-01') })
    expect(s.plant.x).toBe(PLANT_SLOT.x * PLOT.tile)
    expect(s.plant.y + s.plant.h).toBe(rowBottom(PLANT_SLOT.y))
    expect(plantCells()).toEqual([{ x: 4, y: 1 }, { x: 5, y: 1 }])
  })

  it('marks a plant thirsty after 7 days without watering, not before', () => {
    const base = { language: lang('fr'), entries: [entry('fr', '2026-07-01')] }
    expect(buildPlotScene({ ...base, now: at('2026-07-07') }).plant.thirsty).toBe(false)
    const s = buildPlotScene({ ...base, now: at('2026-07-08') })
    expect(s.plant.thirsty).toBe(true)
    expect(s.plant.thirstyKey).toBe('plant_seedling_thirsty')
  })

  it('a never-watered plant is not thirsty', () => {
    expect(buildPlotScene({ language: lang('fr'), now: at('2026-07-08') }).plant.thirsty).toBe(false)
  })

  it('precomputed stats (a friend\'s garden) match the same entries', () => {
    const now = at('2026-07-10')
    const fromEntries = buildPlotScene({
      language: lang('fr'),
      entries: [entry('fr', '2026-06-01', 20), entry('fr', '2026-07-05', 2)],
      now,
    })
    const fromStats = buildPlotScene({
      language: lang('fr'),
      stats: { hours: 22, recentHours: 2, lastWatered: '2026-07-05' },
      now,
    })
    expect(fromStats.plant.stage).toBe('sprout')
    expect(fromStats.plant).toEqual(fromEntries.plant)
    expect(fromStats.meta).toEqual(fromEntries.meta)
  })

  it('stats override ignores entries', () => {
    const s = buildPlotScene({
      language: lang('fr'),
      entries: [entry('fr', '2026-07-08', 100)],
      stats: { hours: 0, recentHours: 0, lastWatered: null },
      now: at('2026-07-08'),
    })
    expect(s.plant.stage).toBe('seedling')
    expect(s.plant.thirsty).toBe(false)
  })

  it('includes only this language\'s items, anchored to their row, in painter\'s order', () => {
    const items = [
      { id: 'a', itemKey: 'lantern', languageId: 'fr', x: 8, y: 2 },
      { id: 'b', itemKey: 'fence', languageId: 'fr', x: 0, y: 0 },
      { id: 'c', itemKey: 'bench', languageId: 'de', x: 0, y: 2 },
      { id: 'd', itemKey: 'pond', languageId: 'fr', x: 1, y: 1 },
    ]
    const s = buildPlotScene({ language: lang('fr'), items, now: at('2026-07-01') })
    expect(s.ops.map((o) => o.id)).toEqual(['b', 'd', 'plant', 'a'])
    const lantern = s.ops.find((o) => o.id === 'a')
    expect(lantern.y + lantern.h).toBe(rowBottom(2))
    expect(lantern.h).toBe(32) // tall items draw upward from their cell
  })

  it('drops items placed off-grid', () => {
    const items = [
      { id: 'x', itemKey: 'bench', languageId: 'fr', x: 9, y: 0 }, // 2 wide, overflows
      { id: 'y', itemKey: 'fence', languageId: 'fr', x: 0, y: 3 },
    ]
    const s = buildPlotScene({ language: lang('fr'), items, now: at('2026-07-01') })
    expect(s.ops.map((o) => o.id)).toEqual(['plant'])
  })

  it('carries the flipped flag through', () => {
    const items = [{ id: 'a', itemKey: 'bench', languageId: 'fr', x: 0, y: 2, flipped: true }]
    expect(buildPlotScene({ language: lang('fr'), items, now: at('2026-07-01') }).ops.at(-1).flip).toBe(true)
  })

  it('shows fireflies only at night with a 3+ day streak', () => {
    const base = { language: lang('fr') }
    expect(buildPlotScene({ ...base, streak: 3, now: at('2026-07-01', 23) }).fireflies.length).toBeGreaterThan(0)
    expect(buildPlotScene({ ...base, streak: 2, now: at('2026-07-01', 23) }).fireflies).toEqual([])
    expect(buildPlotScene({ ...base, streak: 5, now: at('2026-07-01', 12) }).fireflies).toEqual([])
  })

  it('is deterministic', () => {
    const input = { language: lang('fr'), entries: [entry('fr', '2026-07-01', 60)], streak: 4, now: at('2026-07-01', 22) }
    expect(buildPlotScene(input)).toEqual(buildPlotScene(input))
  })
})

describe('swapMarkers', () => {
  it('replaces marker pixels and leaves others alone', () => {
    const data = new Uint8ClampedArray([
      ...MARKERS.petal, 255,
      ...MARKERS.center, 255,
      10, 20, 30, 255,
    ])
    swapMarkers(data, [1, 2, 3], [4, 5, 6])
    expect([...data]).toEqual([1, 2, 3, 255, 4, 5, 6, 255, 10, 20, 30, 255])
  })
  it('parses short and long hex', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255])
    expect(hexToRgb('#2563eb')).toEqual([37, 99, 235])
  })
})

describe('plotStyleFor', () => {
  it('uses a saved style and falls back per field', async () => {
    const { plotStyleFor, FLOWERS } = await import('./plotScene.js')
    expect(plotStyleFor({ id: 'x', plot_style: { flower: 'rose', ground: 'zen' } })).toEqual({ flower: 'rose', ground: 'zen' })
    const fb = plotStyleFor({ id: 'x', plot_style: { flower: 'cactus' } })
    expect(FLOWERS).toContain(fb.flower)
    expect(fb.ground).toBe('meadow')
  })
  it('keeps the unstyled default on the original six flowers', async () => {
    const { plotStyleFor, DEFAULT_FLOWERS, FLOWERS } = await import('./plotScene.js')
    expect(DEFAULT_FLOWERS).toEqual(['daisy', 'tulip', 'sunflower', 'rose', 'lavender', 'poppy'])
    expect(FLOWERS.length).toBeGreaterThan(DEFAULT_FLOWERS.length)
    for (const id of ['es', 'de', 'fr', 'ja', 'zh', 'ko', 'hi', 'ar', 'ru', 'it']) {
      expect(DEFAULT_FLOWERS).toContain(plotStyleFor({ id }).flower)
    }
  })
  it('accepts every new species as a saved choice', async () => {
    const { plotStyleFor, FLOWERS } = await import('./plotScene.js')
    for (const flower of FLOWERS) expect(plotStyleFor({ id: 'x', plot_style: { flower } }).flower).toBe(flower)
  })
  it('lists every flower in the Style picker', async () => {
    const { FLOWERS } = await import('./plotScene.js')
    const { FLOWER_SPECIES } = await import('./plotArt.js')
    expect(FLOWER_SPECIES.map((f) => f.key)).toEqual(FLOWERS)
  })
  it('passes the flower and ground into the scene', () => {
    const s = buildPlotScene({ language: { id: 'l1', color: '#3b48d6', plot_style: { flower: 'tulip', ground: 'cottage' } }, entries: [], now: new Date('2026-07-01T12:00:00') })
    expect(s.plant.flower).toBe('tulip')
    expect(s.ground).toBe('cottage')
  })
})

describe('garden visitors', async () => {
  const { gardenVisitors, daysTendedInLastWeek, LADYBIRD_DAYS } = await import('./plotScene.js')
  const base = { stage: 'bloom', band: 'day', season: 'summer' }

  it('a bee comes when words were reviewed today', () => {
    expect(gardenVisitors({ ...base, wordsReviewedToday: 3 })).toContain('bee')
    expect(gardenVisitors({ ...base, wordsReviewedToday: 0 })).not.toContain('bee')
  })

  it('a ladybird comes after a well-tended week', () => {
    expect(gardenVisitors({ ...base, daysTendedThisWeek: LADYBIRD_DAYS })).toContain('ladybird')
    expect(gardenVisitors({ ...base, daysTendedThisWeek: LADYBIRD_DAYS - 1 })).not.toContain('ladybird')
    expect(gardenVisitors({ ...base, stage: 'seedling', daysTendedThisWeek: 7 })).not.toContain('ladybird')
  })

  it('butterflies come to blooming plants, a snail to resting ones', () => {
    expect(gardenVisitors({ ...base, stage: 'sprout' })).not.toContain('butterfly')
    expect(gardenVisitors({ ...base, stage: 'flourish' })).toContain('butterfly')
    expect(gardenVisitors({ ...base, thirsty: true })).toContain('snail')
  })

  it('flyers stay in at night; nobody visits in winter or without a plant', () => {
    const night = gardenVisitors({ ...base, band: 'night', wordsReviewedToday: 2, thirsty: true })
    expect(night).not.toContain('bee')
    expect(night).not.toContain('butterfly')
    expect(night).toContain('snail')
    expect(gardenVisitors({ ...base, season: 'winter', wordsReviewedToday: 2, thirsty: true })).toEqual([])
    expect(gardenVisitors({ stage: null, wordsReviewedToday: 2 })).toEqual([])
  })

  it('counts distinct tended days in the last week', () => {
    const now = new Date('2026-06-15T12:00:00')
    const e = (date) => ({ date, languageId: 'es' })
    expect(daysTendedInLastWeek([e('2026-06-15'), e('2026-06-15'), e('2026-06-12'), e('2026-06-09'), e('2026-06-08')], now)).toBe(3)
  })

  it('the scene carries its visitors', () => {
    const now = new Date('2026-06-15T12:00:00')
    const language = { id: 'es', color: '#d94f70' }
    const entries = ['2026-06-15', '2026-06-14', '2026-06-13'].map((date) => ({ id: date, date, languageId: 'es', type: 'reading', hours: 30, minutes: 0 }))
    const s = buildPlotScene({ language, entries, now, wordsReviewedToday: 4 })
    expect(s.visitors).toEqual(['bee', 'ladybird', 'butterfly'])
    expect(buildPlotScene({ now }).visitors).toEqual([])
  })
})
