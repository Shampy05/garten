// PROTOTYPE (sand jar, `?jar`): the period as a pixel-art glass jar of sand.
// Every session pours a layer in its language's colour, oldest at the
// bottom; layer thickness ∝ minutes. The rim is the period's goal (weekly
// goal × days / 7); time beyond it heaps above the rim as a dome, the
// overflow reward. Layers settle unevenly (a per-session wobble hashed from
// the entry id), and days with no practice leave a pale dust line.
//
// Pure: `buildSandJar` lays the jar out in logical pixels, `jarPixels` turns
// a layout into rows of hex colours (null = transparent), in the style of
// tileArt.js. SandJar.vue paints the rows onto a tiny canvas.

import { toHexColor } from './color.js'
import { daysBetween } from './date.js'

const minsOf = (e) => (Number(e.hours) || 0) * 60 + (Number(e.minutes) || 0)
const FALLBACK_COLOR = '#16a34a'

// Logical canvas and jar geometry (all integer pixels). The jar's glass
// outline is at `wallL`/`wallR`; sand lives in columns innerL..innerR.
// Rows above `rimY` are headroom for the overflow heap.
export const JAR_SIZE = { width: 60, height: 72 }

export function jarGeometry({ width, height } = JAR_SIZE) {
  const cx = width / 2
  const innerW = Math.round(width * 0.72 / 2) * 2 // even, centred
  const innerL = Math.round(cx - innerW / 2)
  const innerR = innerL + innerW - 1
  const floorY = height - 2 // the glass base row; the row below is shadow
  const rimY = Math.round(height * 0.25) // top row of the lip
  return {
    width, height, cx,
    innerL, innerR, innerW,
    wallL: innerL - 1, wallR: innerR + 1,
    lipL: innerL - 2, lipR: innerR + 2,
    floorY, rimY,
    innerHeight: floorY - rimY, // rows of sand between the base and the rim
    headroom: rimY - 3, // tallest heap, leaving room for its sparkle
  }
}

// ---- deterministic noise -------------------------------------------------

export function hashString(s) {
  let h = 2166136261
  const str = String(s)
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// A smooth lumpy line, one value per interior column in [-1, 1]: hashed
// control points every few pixels, cosine-interpolated.
function wobbleProfile(seed, n) {
  const r = rng(seed)
  const step = 6 + Math.floor(r() * 5)
  const pts = Array.from({ length: Math.ceil(n / step) + 2 }, () => r() * 2 - 1)
  const out = []
  const phase = Math.floor(r() * step)
  for (let x = 0; x < n; x++) {
    const p = (x + phase) / step
    const i = Math.floor(p)
    const t = (1 - Math.cos((p - i) * Math.PI)) / 2
    out.push(pts[i] * (1 - t) + pts[i + 1] * t)
  }
  return out
}

// ---- layout ----------------------------------------------------------------

function byPour(a, b) {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  const ca = a.createdAt || ''
  const cb = b.createdAt || ''
  if (ca !== cb) return ca < cb ? -1 : 1
  return String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0
}

/**
 * Lay a period's sessions out as sand in a jar.
 * Heights `h0`/`h1` are logical pixels above the jar floor. Up to
 * `geometry.innerHeight` they are flat strata; above it they are the peak
 * height of a dome-shaped heap (the overflow). `y0`/`y1` are the same
 * levels as canvas rows (y grows downward).
 */
export function buildSandJar({ entries = [], languages = [], range = null, weeklyGoalHours = null, today = null, size = JAR_SIZE } = {}) {
  const g = jarGeometry(size)
  const colorOf = new Map(languages.map((l) => [l.id, toHexColor(l.color || FALLBACK_COLOR)]))

  const sessions = entries
    .filter((e) => minsOf(e) > 0)
    .filter((e) => !range || (e.date >= range.start && e.date <= range.end))
    .slice()
    .sort(byPour)

  const totalMinutes = sessions.reduce((s, e) => s + minsOf(e), 0)
  const days = range ? daysBetween(range.start, range.end) + 1 : null
  const goalHours = days && Number(weeklyGoalHours) > 0 ? (Number(weeklyGoalHours) * days) / 7 : null
  const goalMinutes = goalHours ? goalHours * 60 : null

  // Rows per minute. Without a goal the jar is sized to the total (not quite
  // brim-full, so it never reads as "goal met").
  const H = g.innerHeight
  const rowsPerMin = goalMinutes ? H / goalMinutes : totalMinutes ? (H * 0.92) / totalMinutes : 0

  // Above the rim, rows of sand become a dome over the lip. A dome of peak
  // k over base B holds π·B·k/4 px², so k = 4·innerW·rows / (π·B). Very large
  // overflows are squeezed to fit the headroom.
  const baseW = g.lipR - g.lipL + 1
  const domeK = (rows) => (4 * g.innerW * rows) / (Math.PI * baseW)
  const totalRows = totalMinutes * rowsPerMin
  const fullPeak = totalRows > H ? domeK(totalRows - H) : 0
  const squeeze = fullPeak > g.headroom ? g.headroom / fullPeak : 1
  const level = (rows) => (rows <= H ? rows : H + domeK(rows - H) * squeeze)

  // First pass: heights. Back-to-back sessions in one language are grouped
  // into bands at least ~1.5 rows thick; bands alternate between two shades
  // so a month of German still reads as separate pours, and every session
  // in a band settles along the band's contour (so a year of thin sessions
  // makes coherent wavy strata, not noise).
  let acc = 0
  const raw = sessions.map((e) => {
    const m = minsOf(e)
    const r0 = acc * rowsPerMin
    acc += m
    return { e, m, r0, r1: acc * rowsPerMin }
  })
  const bands = []
  for (const s of raw) {
    const band = bands[bands.length - 1]
    if (band && band.languageId === s.e.languageId && band.rows < 1.5) {
      band.items.push(s)
      band.rows += s.r1 - s.r0
    } else {
      const shade = band && band.languageId === s.e.languageId ? 1 - band.shade : 0
      bands.push({ languageId: s.e.languageId, shade, rows: s.r1 - s.r0, items: [s] })
    }
  }

  const layers = []
  for (const band of bands) {
    const first = band.items[0].e
    const seed = hashString(first.id ?? `${first.date}-${first.languageId}`)
    // Thick bands settle lumpier; thin ones lie nearly flat.
    const amp = Math.min(3, Math.max(0.8, band.rows * 1.2))
    const wobble = wobbleProfile(seed, g.innerW).map((v) => v * amp)
    for (const { e, m, r0, r1 } of band.items) {
      const h0 = level(r0)
      const h1 = level(r1)
      layers.push({
        id: e.id,
        languageId: e.languageId,
        color: colorOf.get(e.languageId) || FALLBACK_COLOR,
        date: e.date,
        minutes: m,
        h0, h1,
        y0: g.floorY - h0,
        y1: g.floorY - h1,
        mound: h1 > H,
        shade: band.shade,
        seed: hashString(e.id ?? `${e.date}-${e.languageId}-${m}`),
        wobble,
      })
    }
  }

  // Dust: a gap of one or more empty days between consecutive sessions.
  const dustLines = []
  for (let i = 1; i < layers.length; i++) {
    const gap = daysBetween(layers[i - 1].date, layers[i].date) - 1
    if (gap > 0) dustLines.push({ index: i - 1, h: layers[i].h0, y: g.floorY - layers[i].h0, gapDays: gap })
  }

  // Pace: where the sand would be today if the goal were spread evenly over
  // the period (only while the period is under way).
  let paceLevel = null
  if (goalMinutes && today && range && today >= range.start && today < range.end) {
    paceLevel = (H * (daysBetween(range.start, today) + 1)) / days
  }

  const overMinutes = goalMinutes ? Math.max(0, totalMinutes - goalMinutes) : 0
  const byLang = new Map()
  for (const l of layers) byLang.set(l.languageId, (byLang.get(l.languageId) || 0) + l.minutes)
  const topLanguageId = [...byLang.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  return {
    geometry: g,
    layers,
    dustLines,
    rimY: g.rimY,
    rimLevel: H,
    topLevel: layers.length ? layers[layers.length - 1].h1 : 0,
    overflow: overMinutes > 0 ? { minutes: overMinutes, peak: fullPeak * squeeze, squeezed: squeeze < 1 } : null,
    totalMinutes,
    totalHours: totalMinutes / 60,
    goalHours,
    days,
    pct: goalMinutes ? totalMinutes / goalMinutes : null,
    paceLevel,
    topLanguageId,
  }
}

// ---- pixels ----------------------------------------------------------------

function mix(hex, target, t) {
  const a = toHexColor(hex)
  const b = toHexColor(target)
  const ch = (h, i) => parseInt(h.slice(i, i + 2), 16)
  return '#' + [1, 3, 5].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t).toString(16).padStart(2, '0')).join('')
}

export const JAR_COLORS = {
  outline: '#3f4d44',
  glass: '#eaf1ec', // empty glass interior
  glassBack: '#dbe5de', // the back of the mouth, under the lip
  glint: '#ffffff',
  lip: '#c4d1c8',
  shadow: '#d6dccb',
  tick: '#9aab9f',
  dust: '#f3ecd6',
  gold: '#d8b65c',
  goldDeep: '#8a6a1f',
  goldGlint: '#fff6d6',
}

// First index i with arr[i] > z (arr is non-decreasing), or arr.length.
function firstAbove(arr, z) {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (arr[mid] > z) hi = mid
    else lo = mid + 1
  }
  return lo
}

/**
 * The jar as rows of hex colours (null = transparent).
 * opts.level   pour progress: sand only up to this height (default: all)
 * opts.active  languageId to keep bright; others fade
 * opts.frame   animation frame, flickers the pouring stream
 */
export function jarPixels(model, { level = Infinity, active = null, frame = 0 } = {}) {
  const g = model.geometry
  const C = JAR_COLORS
  const H = model.rimLevel
  const { width: W, height: Ht, floorY } = g
  const rows = Array.from({ length: Ht }, () => Array(W).fill(null))
  const set = (x, y, c) => { if (y >= 0 && y < Ht && x >= 0 && x < W) rows[y][x] = c }
  const get = (x, y) => (y >= 0 && y < Ht && x >= 0 && x < W ? rows[y][x] : null)
  const isGlass = (c) => c === C.glass || c === C.glassBack
  // Glass over whatever is behind it: paler sand, or a flat glass tone.
  const glaze = (x, y, onGlass, t) => { const u = get(x, y); set(x, y, !u || isGlass(u) ? onGlass : mix(u, '#ffffff', t)) }

  const pouring = level < model.topLevel
  const visible = model.layers.filter((l) => l.h0 < level)
  const goalMet = model.pct != null && model.pct >= 1 && !pouring

  // --- empty glass, with the back of the mouth a shade darker
  for (let y = g.rimY; y < floorY; y++) {
    for (let x = g.innerL; x <= g.innerR; x++) set(x, y, y <= g.rimY + 3 ? C.glassBack : C.glass)
  }

  // --- sand: per column, each layer's top surface (non-decreasing)
  const innerIdx = (x) => x - g.innerL
  const baseHalf = (g.lipR - g.lipL + 1) / 2
  const domeCx = (g.lipL + g.lipR + 1) / 2
  const surfaces = [] // surfaces[x] = [S_0, S_1, ...]
  for (let x = g.lipL; x <= g.lipR; x++) {
    const inJar = x >= g.innerL && x <= g.innerR
    const dx = (x + 0.5 - domeCx) / baseHalf
    const dome = Math.sqrt(Math.max(0, 1 - dx * dx))
    // Poured sand settles higher in the middle (zero-mean): a real hill near
    // the floor, a gentle dome higher up.
    const coneShape = Math.cos((dx * Math.PI) / 2) - 2 / Math.PI
    let prev = 0
    const col = []
    for (const l of visible) {
      const top = Math.min(l.h1, level)
      const thick = top - l.h0
      let s
      if (top <= H) {
        if (!inJar) s = 0
        else {
          // Settle unevenly, but cover what's below, and stay under the rim.
          const cone = coneShape * (1.4 + 6 * Math.max(0, 1 - top / (H * 0.35)))
          s = Math.min(H, Math.max(prev + thick * 0.45, top + l.wobble[innerIdx(x)] + cone))
        }
      } else {
        const lump = inJar ? l.wobble[innerIdx(x)] * 0.3 * dome : 0
        s = H + Math.max(0, (top - H) * dome + lump)
        if (!inJar && s <= H + 0.5) s = 0
      }
      prev = Math.max(prev, s)
      col.push(prev)
    }
    surfaces[x] = col
  }

  const tones = visible.map((l) => {
    let base = l.shade ? mix(l.color, '#000000', 0.13) : l.color
    if (active && l.languageId !== active) base = mix(base, C.glass, 0.75)
    return { base, grain: mix(base, '#ffffff', 0.13), top: mix(base, '#ffffff', 0.3) }
  })

  for (let x = g.lipL; x <= g.lipR; x++) {
    const col = surfaces[x]
    if (!col.length) continue
    const topS = col[col.length - 1]
    const inJar = x >= g.innerL && x <= g.innerR
    for (let y = 0; y < floorY; y++) {
      const z = floorY - y - 0.5
      if (z >= topS) continue
      if (!inJar && z < H) continue // the lip itself, not sand
      const i = firstAbove(col, z)
      if (i >= col.length) continue
      const t = tones[i]
      let c = hash2(x, y, visible[i].seed) < 0.12 ? t.grain : t.base
      if (z + 1 >= topS) c = t.top // sunlit top grains
      set(x, y, c)
    }
  }

  // --- dust: empty days between sessions leave a pale line, paler for a
  // longer gap. Thinned so long periods don't turn into stripes.
  // Over a quarter or a year only gaps of several days count.
  const minGap = Math.max(1, Math.round((model.days || 30) / 40))
  let lastDust = -Infinity
  for (const d of model.dustLines) {
    if (d.h >= level || d.gapDays < minGap || d.h - lastDust < 2.5) continue
    lastDust = d.h
    // A sprinkle of pale specks, denser for a longer gap.
    const density = d.gapDays >= 5 ? 0.9 : d.gapDays >= 2 ? 0.65 : 0.4
    for (let x = g.innerL; x <= g.innerR; x++) {
      const col = surfaces[x]
      const s = col[d.index]
      if (s == null || s >= col[col.length - 1] - 0.5 || s < 0.5) continue
      if (hash2(x, d.index, 977) >= density) continue
      const y = floorY - 1 - Math.floor(s - 0.01)
      const u = get(x, y)
      if (u && !isGlass(u)) set(x, y, mix(u, C.dust, 0.5))
    }
  }

  // --- the pouring stream, in the colour of the layer filling now
  if (pouring && visible.length) {
    const l = visible[visible.length - 1]
    const t = tones[visible.length - 1]
    const sx = Math.floor(g.cx) - 1
    for (let x = sx; x < sx + 2; x++) {
      const topS = surfaces[x][surfaces[x].length - 1]
      const yStop = floorY - 1 - Math.floor(topS)
      for (let y = 0; y < yStop; y++) set(x, y, hash2(x, y - frame, l.seed) < 0.3 ? t.grain : t.base)
    }
  }

  // --- glass over the sand
  // Walls: dark outline, with a pale inner pixel of glass thickness.
  for (let y = g.rimY + 2; y < floorY; y++) {
    set(g.wallL, y, C.outline)
    set(g.wallR, y, C.outline)
    glaze(g.innerL, y, C.glass, 0.22)
    glaze(g.innerR, y, C.glass, 0.22)
  }
  // Rounded base: corners step in twice, then the glass floor and a shadow.
  for (const [x, y] of [[g.wallL, floorY - 1], [g.wallR, floorY - 1], [g.wallL, floorY - 2], [g.wallR, floorY - 2], [g.innerL, floorY - 1], [g.innerR, floorY - 1]]) set(x, y, null)
  set(g.innerL, floorY - 2, C.outline)
  set(g.innerR, floorY - 2, C.outline)
  set(g.innerL + 1, floorY - 1, C.outline)
  set(g.innerR - 1, floorY - 1, C.outline)
  for (let x = g.innerL + 2; x < g.innerR - 1; x++) set(x, floorY, C.outline)
  for (let x = g.innerL + 1; x < g.innerR; x++) set(x, floorY + 1, C.shadow)
  // Long glint down the left, a short one top right.
  const hx = g.innerL + 2
  for (let y = g.rimY + 5; y < floorY - 4; y++) {
    if (y === floorY - 10 || y === floorY - 9) continue // a break in the glint
    glaze(hx, y, C.glint, 0.5)
  }
  glaze(hx + 1, g.rimY + 5, C.glint, 0.5)
  for (let y = g.rimY + 5; y < g.rimY + 8; y++) glaze(g.innerR - 2, y, C.glint, 0.4)
  if (model.goalHours) {
    // Measuring-jar ticks at a quarter, half and three quarters of the goal.
    for (const f of [0.25, 0.5, 0.75]) {
      const y = floorY - 1 - Math.floor(H * f)
      for (let x = g.innerR - (f === 0.5 ? 3 : 2); x < g.innerR; x++) {
        const u = get(x, y)
        set(x, y, isGlass(u) ? C.tick : mix(u, '#1b211d', 0.3))
      }
    }
  }
  // Pace notch: a little pointer outside the left wall at today's pace.
  if (model.paceLevel != null && !pouring) {
    const y = floorY - 1 - Math.floor(model.paceLevel)
    set(g.wallL - 1, y, C.goldDeep)
    set(g.wallL - 2, y, C.goldDeep)
    set(g.wallL - 2, y - 1, C.goldDeep)
    set(g.wallL - 2, y + 1, C.goldDeep)
  }
  // Lip: a two-row glass band, one pixel proud of the walls. The rim is the
  // goal line; it turns gold once the goal is met.
  for (let x = g.lipL; x <= g.lipR; x++) {
    const end = x === g.lipL || x === g.lipR
    const u1 = get(x, g.rimY + 1)
    const sand1 = u1 && !isGlass(u1)
    if (goalMet) {
      // Goal met: the rim becomes a gold band, glinting on top.
      set(x, g.rimY, end ? C.goldDeep : x === g.lipL + 2 || x === g.lipL + 3 ? C.goldGlint : C.gold)
      set(x, g.rimY + 1, C.goldDeep)
    } else {
      set(x, g.rimY, C.outline)
      set(x, g.rimY + 1, end ? C.outline : sand1 ? mix(u1, '#ffffff', 0.45) : C.lip)
    }
  }

  // --- reward sparkle over the heap
  if (model.overflow && !pouring) {
    const px = Math.floor(g.cx) + 4
    const peak = surfaces[px][surfaces[px].length - 1]
    const cy = floorY - 1 - Math.floor(peak) - 3
    set(px, cy, C.goldGlint)
    set(px - 1, cy, C.gold); set(px + 1, cy, C.gold)
    set(px, cy - 1, C.gold); set(px, cy + 1, C.gold)
  }
  return rows
}
