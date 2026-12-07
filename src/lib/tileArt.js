// Calendar tile art: each studied day is a small square of pixel art. One
// language is a flat tile in its colour; two or more become a little
// patchwork quilt (see paintQuilt). Quieter days are paler, and a 16-bit
// bevel gives every tile the raised look of the pixel plots. Streak days get
// a gold sparkle in the corner. Pure: returns rows of hex colours;
// Heatmap.vue paints them onto a canvas once per distinct tile and reuses
// the image.

import { toHexColor } from './color.js'

// Hex in, hex out (color.js's lighten/darken return rgb() strings, which
// can't be fed back in).
function mix(hex, target, t) {
  const h = toHexColor(hex)
  const ch = (i) => parseInt(h.slice(i, i + 2), 16)
  const out = [1, 3, 5].map((i) => Math.round(ch(i) + (target - ch(i)) * t))
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('')
}
const lightenColor = (hex, t) => mix(hex, 255, t)
const darkenColor = (hex, t) => mix(hex, 0, t)

export const EMPTY_TILE = '#e8ebdf'
const EMPTY_EDGE = '#d6dbc9'
const GOLD = '#d8b65c'
const GOLD_GLINT = '#fff6d6'

// How pale a day is drawn: 0 = full colour. Four levels keep the look chunky.
export function tileFade(minutes) {
  if (minutes <= 0) return 1
  if (minutes < 25) return 0.62
  if (minutes < 50) return 0.42
  if (minutes < 90) return 0.2
  return 0
}

// Language shares for a day, largest first. `byLanguage` is { id: minutes }.
export function tileBands(byLanguage, colorFor) {
  const entries = Object.entries(byLanguage || {}).filter(([, m]) => m > 0)
  const total = entries.reduce((s, [, m]) => s + m, 0)
  if (!total) return []
  return entries
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .map(([id, m]) => ({ color: toHexColor(colorFor(id)), share: m / total }))
}

function colorAt(bands, t) {
  let acc = 0
  for (const b of bands) {
    acc += b.share
    if (t < acc - 1e-9) return b.color
  }
  return bands[bands.length - 1].color
}

// A day in two or more languages is a little patchwork quilt: four patches
// shared out by minutes (every language gets at least one, up to four
// languages), each patch with its own pattern (plain, polka dots, checks,
// diagonal stripes) and a cream running stitch along the seams. The main
// language takes the top-left patch, and its second patch the opposite
// corner, so two-language days read as a classic diagonal quilt. Year-view
// tiles (6px) are too small for stitches.
export const STITCH = '#fff7e0'
const PATCH_ORDER = [[0, 0], [1, 1], [1, 0], [0, 1]] // [col, row]

export function quiltPatches(bands) {
  const top = bands.slice(0, 4)
  const counts = top.map((b) => Math.max(1, Math.round(b.share * 4)))
  const sum = () => counts.reduce((a, b) => a + b, 0)
  while (sum() > 4) counts[counts.indexOf(Math.max(...counts))]--
  while (sum() < 4) counts[0]++
  const patches = []
  top.forEach((b, i) => { for (let k = 0; k < counts[i]; k++) patches.push(b.color) })
  return patches
}

function paintQuilt(rows, bands, tint, size) {
  const half = size / 2
  quiltPatches(bands).forEach((color, i) => {
    const [px, py] = PATCH_ORDER[i]
    const c = tint(color)
    for (let y = 0; y < half; y++) {
      for (let x = 0; x < half; x++) {
        let col = c
        if (i === 1 && x % 3 === 1 && y % 3 === 1) col = lightenColor(c, 0.55) // polka dots
        if (i === 2 && ((x >> 1) + (y >> 1)) % 2) col = lightenColor(c, 0.25) // checks
        if (i === 3 && (x + y) % 4 === 0) col = lightenColor(c, 0.4) // stripes
        rows[py * half + y][px * half + x] = col
      }
    }
  })
  if (size < 10) return
  const seam = half - 1
  for (let i = 1; i < size - 1; i += 2) {
    rows[seam][i] = STITCH
    rows[i][seam] = STITCH
  }
}

// One tile as `size` rows of `size` hex colours.
export function tilePixels({ bands = [], minutes = 0, size = 16, streak = false } = {}) {
  const rows = Array.from({ length: size }, () => Array(size).fill(EMPTY_TILE))
  const last = size - 1

  if (!bands.length || minutes <= 0) {
    // Pressed-in empty day: a darker edge bottom and right.
    for (let i = 0; i < size; i++) { rows[last][i] = EMPTY_EDGE; rows[i][last] = EMPTY_EDGE }
    return rows
  }

  const fade = tileFade(minutes)
  const tint = (c) => (fade ? lightenColor(c, fade) : c)

  if (bands.length > 1) {
    paintQuilt(rows, bands, tint, size)
  } else {
    for (let y = 0; y < size; y++) rows[y].fill(tint(bands[0].color))
  }

  // 16-bit bevel from the main language: light top/left, dark bottom/right.
  const base = tint(bands[0].color)
  const hi = lightenColor(base, 0.5)
  const lo = darkenColor(base, 0.28)
  for (let i = 0; i < size; i++) {
    rows[0][i] = hi; rows[i][0] = hi
    rows[last][i] = lo; rows[i][last] = lo
  }

  if (streak) {
    if (size >= 10) {
      // A 3x3 gold plus, one pixel in from the top-right corner.
      const cx = last - 2, cy = 2
      rows[cy][cx] = GOLD_GLINT
      rows[cy - 1][cx] = GOLD; rows[cy + 1][cx] = GOLD
      rows[cy][cx - 1] = GOLD; rows[cy][cx + 1] = GOLD
    } else {
      rows[0][last] = GOLD
    }
  }
  return rows
}
