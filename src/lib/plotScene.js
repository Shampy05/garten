// Per-language garden plot: pure view-model for the pixel-art hero.
//
// One plot = one language. A 160×96 logical canvas: the top 48px is sky, the
// bottom 48px is ground split into 3 depth rows × 10 columns of 16px tiles.
// The language's plant stands in the middle row; decorations the gardener has
// placed occupy other cells. Like buildGardenScene, everything here is pure
// and deterministic (`now` injected) so tests can pin time and season, and
// PlotView.vue renders the result with no further logic.

import { growthStage, STAGE_HOURS, hashSeed } from './avatar.js'
import { skyBand, seasonFor, celestialFor, loggedHoursByLanguage, recentHoursByLanguage } from './gardenScene.js'
import { lastWateredByLanguage } from './nextAction.js'
import { localDateStr } from './date.js'
import { spriteSize } from './spriteAtlas.js'

export const PLOT = { w: 160, h: 96, tile: 16, cols: 10, rows: 3, groundTop: 48 }

// The plant's reserved footprint: columns 4–5 of the middle row.
export const PLANT_SLOT = { x: 4, y: 1, w: 2 }

// A plant un-watered this many days shows its thirsty sprite (matches the
// 7-day droop threshold of the old panorama scene).
export const THIRSTY_DAYS = 7

// Garden visitors: small critters that turn up because of something real the
// gardener did (or didn't) do in this language. Each one is a quiet nod, never
// a prompt or a penalty.
//   bee       → words in this language were reviewed today (bees pollinate)
//   ladybird  → this language was tended on LADYBIRD_DAYS+ of the last 7 days
//   butterfly → the plant has reached bloom or flourish
//   snail     → the plot has rested THIRSTY_DAYS+ days; a snail keeps it
//               company until the gardener is back (not a telling-off)
// Flying insects stay away at night and in winter; snails and ladybirds
// hibernate in winter too.
export const LADYBIRD_DAYS = 3
export const VISITORS = ['bee', 'ladybird', 'butterfly', 'snail']

export function gardenVisitors({ stage = null, thirsty = false, daysTendedThisWeek = 0, wordsReviewedToday = 0, band = 'day', season = 'summer' } = {}) {
  if (!stage || season === 'winter') return []
  const out = []
  const daylight = band !== 'night'
  if (wordsReviewedToday > 0 && daylight) out.push('bee')
  if (daysTendedThisWeek >= LADYBIRD_DAYS && stage !== 'seedling') out.push('ladybird')
  if ((stage === 'bloom' || stage === 'flourish') && daylight) out.push('butterfly')
  if (thirsty) out.push('snail')
  return out
}

// Distinct days in the last 7 (today included) with a session in this language.
export function daysTendedInLastWeek(langEntries = [], now = new Date()) {
  const today = localDateStr(now)
  const days = new Set()
  for (const e of langEntries) {
    if (!e?.date) continue
    const d = daysBetweenStr(e.date, today)
    if (d >= 0 && d < 7) days.add(e.date)
  }
  return days.size
}

const STAGE_ORDER = ['seedling', 'sprout', 'bloom', 'flourish']

// Grass base colour per season. Rows are shaded from this in the renderer's
// placeholder ground, and the season name picks ground_<season>.png.
export const SEASON_GRASS = {
  spring: '#8fd16f',
  summer: '#72c05a',
  autumn: '#b5b25a',
  winter: '#8fa88a',
}

// The plot's customisable look, stored per language in languages.plot_style
// ({ flower, ground }). Unknown or missing values fall back to a flower picked
// from the language id (so plots differ out of the box) and a meadow.
//
// The fallback hashes over DEFAULT_FLOWERS only, the original six. Growing
// that list would silently change the flower of every plot nobody has styled,
// so new species go in FLOWERS (the Style picker) and never in the default.
export const DEFAULT_FLOWERS = ['daisy', 'tulip', 'sunflower', 'rose', 'lavender', 'poppy']
export const FLOWERS = [
  ...DEFAULT_FLOWERS,
  'cherry', 'lotus', 'peony', 'hibiscus', 'carnation', 'iris', 'cornflower',
  'chamomile', 'marigold', 'lily', 'orchid', 'bluebell', 'camellia',
]
export const GROUNDS = ['meadow', 'wildflower', 'cottage', 'zen']

export function plotStyleFor(language) {
  const raw = language?.plot_style || {}
  const flower = FLOWERS.includes(raw.flower)
    ? raw.flower
    : DEFAULT_FLOWERS[hashSeed(String(language?.id ?? '')) % DEFAULT_FLOWERS.length]
  const ground = GROUNDS.includes(raw.ground) ? raw.ground : 'meadow'
  return { flower, ground }
}

// Bottom edge (in logical px) of a ground row; sprites anchor their feet here.
export function rowBottom(row) {
  return PLOT.groundTop + (row + 1) * PLOT.tile
}

export function plantCells() {
  return Array.from({ length: PLANT_SLOT.w }, (_, i) => ({ x: PLANT_SLOT.x + i, y: PLANT_SLOT.y }))
}

// Where the plant is in its growth arc, for the "12h to bloom" readout.
export function stageProgress(hours = 0) {
  const stage = growthStage(hours)
  const idx = STAGE_ORDER.indexOf(stage)
  const next = STAGE_ORDER[idx + 1] || null
  if (!next) return { stage, next: null, hoursToNext: 0, fraction: 1 }
  const floor = idx === 0 ? 0 : STAGE_HOURS[stage]
  const ceil = STAGE_HOURS[next]
  return {
    stage,
    next,
    hoursToNext: Math.max(0, ceil - hours),
    fraction: Math.min(1, Math.max(0, (hours - floor) / (ceil - floor))),
  }
}

function daysBetweenStr(fromStr, toStr) {
  const a = new Date(fromStr + 'T12:00:00')
  const b = new Date(toStr + 'T12:00:00')
  return Math.round((b - a) / 86400000)
}

// An item instance → a sprite op, or null if it is off-grid.
function itemOp(item) {
  const key = 'item_' + item.itemKey
  const { w, h } = spriteSize(key)
  const cellsW = Math.max(1, Math.round(w / PLOT.tile))
  if (item.x < 0 || item.y < 0 || item.y >= PLOT.rows || item.x + cellsW > PLOT.cols) return null
  return {
    kind: 'item',
    id: item.id,
    key,
    itemKey: item.itemKey,
    row: item.y,
    col: item.x,
    x: item.x * PLOT.tile,
    y: rowBottom(item.y) - h,
    w,
    h,
    flip: !!item.flipped,
  }
}

// Reading-stack tier for a count of finished books: 1 / 2–3 / 4–5 / 6+.
export function readStackTier(count) {
  const n = Number(count) || 0
  if (n <= 0) return 0
  if (n >= 6) return 4
  if (n >= 4) return 3
  if (n >= 2) return 2
  return 1
}

// Where the reading stack prefers to sit: the middle row first, off to the
// plant's sides, then the front, then the back. Never a plant cell. Not the
// front row first: on a phone the HUD plates along the bottom of the plot
// (growth line, Customise) cover it.
const READ_STACK_CELLS = [1, 2, 0].flatMap((y) =>
  [7, 2, 8, 1, 6, 3, 9, 0].map((x) => ({ x, y }))
).filter((c) => !(c.y === PLANT_SLOT.y && c.x >= PLANT_SLOT.x && c.x < PLANT_SLOT.x + PLANT_SLOT.w))

// The reading stack as a tinted item op on the first free cell, or null.
// It yields to the gardener's own decorations: if they place something on
// its cell, the stack moves to the next free one.
function readStackOp(count, tint, ops) {
  const tier = readStackTier(count)
  if (!tier) return null
  const taken = new Set()
  for (const op of ops) {
    if (op.kind !== 'item') continue
    const cells = Math.max(1, Math.round(op.w / PLOT.tile))
    for (let i = 0; i < cells; i++) taken.add(`${op.col + i},${op.row}`)
  }
  const cell = READ_STACK_CELLS.find((c) => !taken.has(`${c.x},${c.y}`))
  if (!cell) return null
  const key = 'item_readstack' + tier
  const { w, h } = spriteSize(key)
  return {
    kind: 'item',
    id: 'readstack',
    key,
    itemKey: 'readstack' + tier,
    row: cell.y,
    col: cell.x,
    x: cell.x * PLOT.tile,
    y: rowBottom(cell.y) - h,
    w,
    h,
    flip: false,
    tint,
    books: Number(count),
  }
}

export function buildPlotScene({
  language = null,
  entries = [],
  items = [],
  now = new Date(),
  streak = 0,
  // Precomputed { hours, recentHours, lastWatered } for plots whose raw
  // entries the client can't see (a friend's garden). Overrides `entries`.
  stats = null,
  // Words in this language reviewed today (brings the bee).
  wordsReviewedToday = 0,
  // Books finished in this language: a reading stack grows on the plot.
  booksFinished = 0,
} = {}) {
  const hour = now.getHours()
  const sky = skyBand(hour)
  const season = seasonFor(now.getMonth()).name

  // Sun/moon, remapped from the 1200×264 panorama sky into the 160×48 band.
  const c = celestialFor(hour)
  const celestial = {
    kind: c.kind,
    x: Math.round((c.x / 1200) * PLOT.w),
    y: Math.max(6, Math.round((c.y / 264) * PLOT.groundTop)),
  }

  const ops = []
  let meta = null
  let plant = null
  let visitors = []
  const style = plotStyleFor(language)

  if (language) {
    let hours, recentHours, last
    let daysTendedThisWeek = 0
    if (stats) {
      hours = Number(stats.hours) || 0
      recentHours = Number(stats.recentHours) || 0
      last = stats.lastWatered || null
    } else {
      const langEntries = entries.filter((e) => e.languageId === language.id)
      hours = loggedHoursByLanguage(langEntries)[language.id] || 0
      recentHours = recentHoursByLanguage(langEntries, 7, now)[language.id] || 0
      last = lastWateredByLanguage(langEntries)[language.id] || null
      daysTendedThisWeek = daysTendedInLastWeek(langEntries, now)
    }
    const daysSinceWatered = last ? daysBetweenStr(last, localDateStr(now)) : null
    const thirsty = daysSinceWatered != null && daysSinceWatered >= THIRSTY_DAYS
    const progress = stageProgress(hours)

    const size = spriteSize('plant_' + progress.stage)
    plant = {
      kind: 'plant',
      id: 'plant',
      key: 'plant_' + progress.stage,
      thirstyKey: thirsty ? `plant_${progress.stage}_thirsty` : null,
      stage: progress.stage,
      flower: style.flower,
      color: language.color || '#16a34a',
      thirsty,
      row: PLANT_SLOT.y,
      col: PLANT_SLOT.x,
      x: PLANT_SLOT.x * PLOT.tile,
      y: rowBottom(PLANT_SLOT.y) - size.h,
      w: size.w,
      h: size.h,
      flip: hashSeed(language.id) % 2 === 1,
    }
    ops.push(plant)

    for (const it of items) {
      if (it.languageId !== language.id) continue
      const op = itemOp(it)
      if (op) ops.push(op)
    }

    const stack = readStackOp(booksFinished, language.color || '#16a34a', ops)
    if (stack) ops.push(stack)

    meta = { hours, recentHours, daysSinceWatered, ...progress }
    visitors = gardenVisitors({ stage: progress.stage, thirsty, daysTendedThisWeek, wordsReviewedToday, band: sky.band, season })
  }

  // Painter's order: back row first; within a row, left to right; the plant
  // wins ties so a same-row item never covers its stem.
  ops.sort((a, b) => a.row - b.row || a.col - b.col || (a.kind === 'plant' ? 1 : -1))

  const fireflies = sky.band === 'night' && streak >= 3
    ? Array.from({ length: 6 }, (_, i) => {
        const h = hashSeed(`plot-firefly-${i}-${language?.id ?? ''}`)
        return {
          x: 8 + i * 25 + (h % 12),
          y: 30 + ((h >>> 5) % 40),
          phase: (h >>> 11) % 2,
        }
      })
    : []

  return {
    w: PLOT.w,
    h: PLOT.h,
    band: sky.band,
    skyStops: sky.stops.map((s) => s.color),
    season,
    grass: SEASON_GRASS[season],
    ground: style.ground,
    style,
    celestial,
    ops,
    plant,
    fireflies,
    visitors,
    meta,
  }
}
