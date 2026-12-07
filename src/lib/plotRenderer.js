// Canvas renderer for a plot scene (see plotScene.js).
//
// Draws at logical resolution (160×96) into a 2D context; the caller scales
// the canvas up with CSS `image-rendering: pixelated`. Everything has
// procedural / hand-mapped pixel art (plotArt.js), so the plot looks finished
// without any PNGs. A PNG from spriteAtlas, when present, replaces the art
// for that key.
//
// `tick` is a monotonically increasing frame counter (~8 fps from PlotView)
// that drives sway, clouds, seasonal particles and critters. `effect` is an
// optional one-shot animation ({ kind: 'water', t: 0..1 }).

import { SPRITES, getSprite, tintedSprite, hexToRgb, shadeRgb } from './spriteAtlas.js'
import { hashSeed } from './avatar.js'
import { PLOT } from './plotScene.js'
import { ITEM_ART, mapPixels } from './plotArt.js'

// -- colour helpers ------------------------------------------------------------------

const toArr = (c) => {
  if (Array.isArray(c)) return c
  const m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(c)
  return m ? [+m[1], +m[2], +m[3]] : hexToRgb(c)
}
const css = ([r, g, b]) => `rgb(${r},${g},${b})`
const shade = (c, amt) => css(shadeRgb(toArr(c), amt))
function mix(a, b, t) {
  const A = toArr(a)
  const B = toArr(b)
  return css(A.map((v, i) => Math.round(v + (B[i] - v) * t)))
}
const mixArr = (a, b, t) => toArr(a).map((v, i) => Math.round(v + (toArr(b)[i] - v) * t))

function px(ctx, x, y, w = 1, h = 1, color) {
  if (color) ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

function disc(ctx, cx, cy, r, color) {
  ctx.fillStyle = color
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.3)
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2 + 1, 1)
  }
}

// Deterministic RNG so the scene doesn't reshuffle between frames.
function rng(seed) {
  let s = (typeof seed === 'number' ? seed : hashSeed(String(seed))) >>> 0 || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// -- sky -------------------------------------------------------------------------------

function drawClouds(ctx, scene, tick) {
  if (scene.band === 'night') return
  const tint = scene.band === 'day' ? '#ffffff' : mix(scene.skyStops[2], '#ffffff', 0.6)
  const under = scene.band === 'day' ? '#e3eef6' : mix(scene.skyStops[1], '#ffffff', 0.35)
  const clouds = [
    { x: 12, y: 10, s: 1 },
    { x: 78, y: 6, s: 0.8 },
    { x: 128, y: 15, s: 1.15 },
  ]
  for (const c of clouds) {
    const span = PLOT.w + 40
    const x = ((c.x + tick * 0.06 * c.s) % span) - 20
    const y = c.y
    const r = Math.round(3 * c.s)
    disc(ctx, x, y + 1, r, under)
    disc(ctx, x + r + 2, y, r + 1, under)
    disc(ctx, x + 2 * r + 4, y + 1, r, under)
    disc(ctx, x, y, r, tint)
    disc(ctx, x + r + 2, y - 1, r + 1, tint)
    disc(ctx, x + 2 * r + 4, y, r, tint)
    px(ctx, x - r, y + r - 1, 3 * r + 9, 2, tint)
  }
}

function drawHills(ctx, scene) {
  const g = scene.grass
  const skyLow = scene.skyStops[2]
  const far = mix(mix(g, skyLow, 0.55), '#6d8aa0', scene.band === 'night' ? 0.4 : 0.12)
  const near = mix(shade(g, -0.18), skyLow, scene.band === 'night' ? 0.45 : 0.15)
  for (let x = 0; x < PLOT.w; x++) {
    const hFar = 7 + Math.round(4 * Math.sin(x / 19) + 2 * Math.sin(x / 7.3 + 1))
    px(ctx, x, PLOT.groundTop - hFar, 1, hFar, far)
    const hNear = 3 + Math.round(3 * Math.sin(x / 13 + 2) + 1.5 * Math.sin(x / 5.1))
    if (hNear > 0) px(ctx, x, PLOT.groundTop - hNear, 1, hNear, near)
  }
  // A few round trees on the near hills.
  const r = rng('hilltrees')
  for (let i = 0; i < 5; i++) {
    const x = Math.round(10 + i * 34 + r() * 14)
    const base = PLOT.groundTop - 3
    disc(ctx, x, base - 3, 3, shade(near, -0.18))
    disc(ctx, x - 1, base - 4, 2, shade(near, -0.05))
    px(ctx, x, base, 1, 2, shade(near, -0.35))
  }
}

function drawSky(ctx, scene, tick) {
  const [top, mid, bottom] = scene.skyStops
  const bandH = 3
  for (let y = 0; y < PLOT.groundTop; y += bandH) {
    const t = y / (PLOT.groundTop - bandH)
    const color = t < 0.55 ? mix(top, mid, t / 0.55) : mix(mid, bottom, (t - 0.55) / 0.45)
    px(ctx, 0, y, PLOT.w, bandH, color)
  }
  if (scene.band === 'night') {
    const r = rng(1234567)
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(r() * PLOT.w)
      const y = 2 + Math.floor(r() * 30)
      const twinkle = (tick + i * 3) % 24 < 2
      px(ctx, x, y, 1, 1, twinkle ? '#ffffff' : '#c9d4e6')
      if (twinkle) {
        px(ctx, x - 1, y, 1, 1, '#8ea0c0')
        px(ctx, x + 1, y, 1, 1, '#8ea0c0')
      }
    }
  }
  const { kind, x, y } = scene.celestial
  if (kind === 'sun') {
    disc(ctx, x, y, 7, mix(bottom, '#fff4c8', 0.45))
    disc(ctx, x, y, 5, '#fbe7a0')
    disc(ctx, x, y, 4, '#f6d36b')
    px(ctx, x - 2, y - 2, 2, 1, '#fff6d6')
  } else {
    disc(ctx, x, y, 6, mix(top, '#c9d4e6', 0.25))
    disc(ctx, x, y, 4, '#eef1f4')
    disc(ctx, x + 2, y - 1, 3, mix(top, '#c9d4e6', 0.25))
  }
  drawClouds(ctx, scene, tick)
  drawHills(ctx, scene)
}

// -- ground ----------------------------------------------------------------------------

const WINTER_SNOW = '#eef3f6'
const WINTER_SHADOW = '#cdd9e3'

function grassBase(scene) {
  return scene.season === 'winter' ? WINTER_SNOW : scene.grass
}

function drawGrassTuft(ctx, x, y, size, dark, light, sway) {
  // Three blades: a taller centre and two short sides, tips catching light.
  const s = sway ? 1 : 0
  px(ctx, x, y - 1, 1, 2, dark)
  px(ctx, x + s, y - size, 1, size - 1, light)
  px(ctx, x - 1, y, 1, 1, dark)
  px(ctx, x - 2 + s, y - 1, 1, 1, light)
  px(ctx, x + 1, y, 1, 1, dark)
  px(ctx, x + 2 + s, y - 1, 1, 1, light)
}

function drawGround(ctx, scene, tick) {
  const base = grassBase(scene)
  const top = PLOT.groundTop
  const depth = PLOT.h - top
  // Smooth stepped depth shading: darker at the horizon, brighter in front.
  for (let y = 0; y < depth; y += 2) {
    const t = y / depth
    px(ctx, 0, top + y, PLOT.w, 2, shade(base, t < 0.5 ? -0.14 + t * 0.2 : -0.04 + (t - 0.5) * 0.14))
  }
  px(ctx, 0, top, PLOT.w, 1, shade(base, -0.24)) // horizon

  const r = rng('ground-' + scene.season + '-' + scene.ground)

  if (scene.ground === 'zen') {
    const sand = scene.season === 'winter' ? WINTER_SNOW : '#e7dcc0'
    for (let y = 0; y < depth; y += 2) px(ctx, 0, top + y, PLOT.w, 2, shade(sand, -0.08 + (y / depth) * 0.1))
    px(ctx, 0, top, PLOT.w, 1, shade(sand, -0.22))
    // Raked arcs around the plant.
    const cx = PLOT.w / 2
    const cy = top + 26
    for (let k = 1; k <= 7; k++) {
      const rx = 10 + k * 9
      const ry = 4 + k * 3
      for (let a = 0; a < Math.PI * 2; a += 0.02) {
        const x = Math.round(cx + Math.cos(a) * rx)
        const y = Math.round(cy + Math.sin(a) * ry)
        if (y > top + 1 && y < PLOT.h && x >= 0 && x < PLOT.w) px(ctx, x, y, 1, 1, shade(sand, -0.14))
      }
    }
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(r() * PLOT.w)
      const y = top + 6 + Math.floor(r() * (depth - 8))
      if (Math.abs(x - cx) < 18) continue
      px(ctx, x, y, 3, 2, '#9b968a')
      px(ctx, x, y, 2, 1, '#c3beb2')
    }
    return
  }

  // Speckle texture so the grass isn't a flat fill.
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(r() * PLOT.w)
    const y = top + 2 + Math.floor(r() * (depth - 2))
    px(ctx, x, y, 1, 1, shade(base, r() < 0.5 ? -0.1 : 0.08))
  }

  if (scene.ground === 'cottage') {
    // A tilled bed across the middle row, with furrows.
    const y0 = top + 18
    const soil = '#8a6446'
    px(ctx, 6, y0, PLOT.w - 12, 13, soil)
    px(ctx, 6, y0, PLOT.w - 12, 1, shade(soil, 0.18))
    px(ctx, 6, y0 + 12, PLOT.w - 12, 1, shade(soil, -0.3))
    for (let y = y0 + 3; y < y0 + 12; y += 3) px(ctx, 8, y, PLOT.w - 16, 1, shade(soil, -0.2))
    // Board edging.
    px(ctx, 5, y0 - 1, PLOT.w - 10, 1, '#a0714a')
    px(ctx, 5, y0 + 13, PLOT.w - 10, 1, '#7a5233')
  }

  // Grass tufts, smaller toward the horizon; a third of them sway.
  const dark = shade(scene.grass, -0.3)
  const light = shade(scene.grass, 0.22)
  for (let i = 0; i < 46; i++) {
    const y = top + 4 + Math.floor(r() * (depth - 5))
    const x = Math.floor(r() * PLOT.w)
    if (scene.ground === 'cottage' && y > top + 16 && y < top + 33 && x > 4 && x < PLOT.w - 4) continue
    const size = y - top < 14 ? 2 : y - top < 30 ? 3 : 4
    const sway = i % 3 === 0 && Math.floor(tick / 6 + i) % 2 === 0
    if (scene.season === 'winter') drawGrassTuft(ctx, x, y, size, '#8fa88a', '#b5c9ae', false)
    else drawGrassTuft(ctx, x, y, size, dark, light, sway)
  }

  if (scene.ground === 'wildflower' && scene.season !== 'winter') {
    const colors = ['#ffffff', '#f6d36b', '#f6b8cb', '#c9a6ef', '#ff9f80']
    for (let i = 0; i < 34; i++) {
      const x = Math.floor(r() * PLOT.w)
      const y = top + 5 + Math.floor(r() * (depth - 6))
      const c = colors[i % colors.length]
      px(ctx, x, y + 1, 1, 1, dark)
      px(ctx, x, y, 1, 1, c)
      if (y - top > 22) {
        px(ctx, x - 1, y, 1, 1, c)
        px(ctx, x + 1, y, 1, 1, c)
        px(ctx, x, y - 1, 1, 1, c)
        px(ctx, x, y, 1, 1, '#f6d36b')
      }
    }
  }

  if (scene.season === 'winter') {
    // Soft blue drifts.
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(r() * PLOT.w)
      const y = top + 6 + Math.floor(r() * (depth - 8))
      px(ctx, x, y, 8 + Math.floor(r() * 10), 1, WINTER_SHADOW)
    }
  }
  if (scene.season === 'autumn') {
    const leaves = ['#d98a2b', '#c8503f', '#e0b04a']
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(r() * PLOT.w)
      const y = top + 3 + Math.floor(r() * (depth - 4))
      px(ctx, x, y, 2, 1, leaves[i % 3])
    }
  }
}

// Seasonal particles drifting over the whole scene.
function drawWeather(ctx, scene, tick) {
  const n = { winter: 26, autumn: 9, spring: 10, summer: 0 }[scene.season] || 0
  const r = rng('weather-' + scene.season)
  for (let i = 0; i < n; i++) {
    const speed = 0.25 + r() * 0.35
    const x0 = r() * PLOT.w
    const y0 = r() * PLOT.h
    const y = (y0 + tick * speed) % PLOT.h
    const x = (x0 + Math.sin((tick + i * 7) / 9) * 3 + tick * (scene.season === 'winter' ? 0.05 : 0.18)) % PLOT.w
    if (scene.season === 'winter') px(ctx, x, y, 1, 1, '#ffffff')
    else if (scene.season === 'autumn') px(ctx, x, y, 2, 1, ['#d98a2b', '#c8503f', '#e0b04a'][i % 3])
    else px(ctx, x, y, 1, 1, '#f6b8cb')
  }
}

function drawBackdrop(ctx, scene, tick) {
  const sky = getSprite(`sky_${scene.band}`)
  if (sky) ctx.drawImage(sky, 0, 0)
  else drawSky(ctx, scene, tick)
  const ground = getSprite(`ground_${scene.season}`)
  if (ground) ctx.drawImage(ground, 0, PLOT.groundTop)
  else drawGround(ctx, scene, tick)
}

// -- plant -----------------------------------------------------------------------------
//
// A 32×48 procedural plant. Species decides the bloom; stage decides height,
// leaves and how many blooms. Petal tones derive from the language colour.

const STEM = '#3f7f47'
const STEM_DARK = '#2b5c33'
const LEAF = '#3f8f45'
const LEAF_LIGHT = '#5cb054'
const LEAF_DARK = '#2b6233'
const SOIL = '#7a563b'

function petalTones(color, thirsty) {
  let p = toArr(color)
  if (thirsty) p = mixArr(p, [154, 154, 142], 0.5)
  return {
    P: css(p),
    H: css(shadeRgb(p, 0.38)),
    S: css(shadeRgb(p, -0.22)),
    D: css(shadeRgb(p, -0.45)),
  }
}

function leafShape(ctx, x, y, dir, len, droop) {
  for (let k = 1; k <= len; k++) {
    const lx = x + dir * k
    const lift = droop ? Math.round(k * 0.45) : -Math.round(k * 0.4)
    const thick = k < len * 0.65 ? 2 : 1
    px(ctx, lx, y + lift - (thick - 1), 1, 1, LEAF_LIGHT)
    if (thick === 2) px(ctx, lx, y + lift, 1, 1, LEAF)
  }
  px(ctx, x + dir, y + (droop ? 1 : 0), 1, 1, LEAF_DARK)
}

// A leafy rosette at the base so a grown plant has some mass.
function basalLeaves(ctx, cx, feet, len, droop) {
  leafShape(ctx, cx - 1, feet - 2, -1, len, droop)
  leafShape(ctx, cx + 2, feet - 2, 1, len, droop)
  leafShape(ctx, cx - 1, feet - 4, -1, len - 2, droop)
  leafShape(ctx, cx + 2, feet - 5, 1, len - 2, droop)
}

function bud(ctx, x, y, t) {
  px(ctx, x - 1, y, 3, 3, LEAF)
  px(ctx, x, y - 1, 1, 1, t.P)
  px(ctx, x - 1, y - 1, 1, 1, LEAF_DARK)
  px(ctx, x + 1, y - 1, 1, 1, LEAF_DARK)
  px(ctx, x, y - 2, 1, 1, t.H)
}

// Fixed (non-petal) flower colours: pollen, centres, stamens.
const POLLEN = '#f2c94c'
const POLLEN_DARK = '#e0ad35'
const POLLEN_LIGHT = '#fbe7a0'
const SEED_DARK = '#2b2620'
const ANTHER = '#b5541c'
const FILAMENT = '#e8e2b0'

// Draw a character map centred on (cx, cy). Each character is a key into
// `pal` (petal tones P/H/S/D plus the extras below); '.' or an unknown key is
// left empty.
function drawMap(ctx, cx, cy, rows, pal) {
  const ox = cx - Math.floor(rows[0].length / 2)
  const oy = cy - Math.floor(rows.length / 2)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]]
      if (c) px(ctx, ox + x, oy + y, 1, 1, c)
    }
  })
}
const mapPalette = (t) => ({ ...t, Y: POLLEN, K: SEED_DARK, G: LEAF, g: LEAF_DARK })

// Bloom heads, centred at (cx, cy). `big` = main bloom, otherwise a side bloom.
const HEADS = {
  daisy(ctx, cx, cy, t, big) {
    const len = big ? 7 : 4
    const n = big ? 12 : 8
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2
      const upper = Math.sin(a) < 0
      for (let d = 2; d <= len; d++) {
        const x = Math.round(cx + Math.cos(a) * d)
        const y = Math.round(cy + Math.sin(a) * d)
        px(ctx, x, y, 1, 1, d === len ? (upper ? t.H : t.S) : t.P)
        if (big && d < len) px(ctx, x + (Math.abs(Math.cos(a)) > 0.5 ? 0 : 1), y + (Math.abs(Math.cos(a)) > 0.5 ? 1 : 0), 1, 1, upper ? t.P : t.S)
      }
    }
    disc(ctx, cx, cy, big ? 2 : 1, '#f2c94c')
    if (big) disc(ctx, cx + 1, cy + 1, 1, '#e0ad35')
    px(ctx, cx - (big ? 1 : 0), cy - (big ? 1 : 0), 1, 1, '#fbe7a0')
    px(ctx, cx + 1, cy + 1, 1, 1, '#c99a2e')
  },
  sunflower(ctx, cx, cy, t, big) {
    const r = big ? 9 : 5
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2
      for (let d = r - 3; d <= r; d++) {
        const x = Math.round(cx + Math.cos(a) * d)
        const y = Math.round(cy + Math.sin(a) * d)
        px(ctx, x, y, 1, 1, Math.sin(a) < -0.2 ? t.H : Math.sin(a) > 0.4 ? t.S : t.P)
      }
    }
    disc(ctx, cx, cy, r - 3, '#5a3b22')
    disc(ctx, cx - 1, cy - 1, Math.max(1, r - 5), '#7a5232')
    if (big) {
      px(ctx, cx + 1, cy, 1, 1, '#3e2716')
      px(ctx, cx - 2, cy + 2, 1, 1, '#3e2716')
      px(ctx, cx + 2, cy - 2, 1, 1, '#3e2716')
    }
  },
  tulip(ctx, cx, cy, t, big) {
    const rows = big
      ? ['.H..P..S.', '.HH.P.SS.', 'HHHPPPPSS', 'HHPPPPPSS', 'HPPPPPPPS', 'HPPPPPPPS', 'PPPPPPPSS', '.PPPPPSS.', '..PPPSS..', '...SSS...']
      : ['.H.P.S.', 'HHPPPSS', 'HPPPPPS', 'PPPPPSS', '.PPPSS.', '..SSS..']
    drawMap(ctx, cx, cy, rows, t)
  },
  rose(ctx, cx, cy, t, big) {
    const r = big ? 6 : 3
    disc(ctx, cx, cy, r, t.P)
    disc(ctx, cx + 1, cy + 1, r - 1, t.S)
    disc(ctx, cx, cy, Math.max(1, r - 1), t.P)
    // Spiral of shadow lines.
    const spiral = big
      ? [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -2], [1, -2], [2, -1], [3, 0], [3, 1], [2, 3], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1], [-2, -3], [-1, -3], [0, -4], [1, -4]]
      : [[0, 0], [1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [0, -2]]
    for (const [dx, dy] of spiral) px(ctx, cx + dx, cy + dy, 1, 1, t.D)
    px(ctx, cx - r + 1, cy - r + 1, 2, 1, t.H)
    px(ctx, cx - r, cy - r + 2, 1, 1, t.H)
    px(ctx, cx - 2, cy + r, 2, 1, LEAF)
    px(ctx, cx + 1, cy + r, 2, 1, LEAF_DARK)
  },
  poppy(ctx, cx, cy, t, big) {
    const r = big ? 7 : 4
    disc(ctx, cx, cy, r, t.P)
    // Four broad petals: notch the outline at the diagonals.
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      px(ctx, cx + dx * (r - 1), cy + dy * (r - 1), 1, 1, t.S)
    }
    px(ctx, cx, cy - r, 1, 1, t.S)
    px(ctx, cx - r + 1, cy - r + 2, 2, 1, t.H)
    px(ctx, cx - r + 2, cy - r + 1, 1, 1, t.H)
    disc(ctx, cx + 1, cy + 1, r - 2, t.S)
    disc(ctx, cx, cy, big ? 2 : 1, '#2b2620')
    px(ctx, cx, cy, 1, 1, '#6b6a3a')
    if (big) {
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2]]) px(ctx, cx + dx, cy + dy, 1, 1, '#2b2620')
    }
  },
  lavender(ctx, cx, cy, t, big) {
    // A tapering spike of florets, light at the tip.
    const n = big ? 9 : 6
    for (let i = 0; i < n; i++) {
      const y = cy - i
      const wide = i < n - 2 && i % 2 === 0
      const c = i >= n - 2 ? t.H : i % 3 === 0 ? t.S : t.P
      px(ctx, cx, y, 1, 1, c)
      if (wide) {
        px(ctx, cx - 1, y, 1, 1, i % 4 === 0 ? t.S : t.P)
        px(ctx, cx + 1, y, 1, 1, t.S)
      }
    }
  },
  cherry(ctx, cx, cy, t, big) {
    // Five round petals with a notch at each tip, a pale centre and stamens.
    const d = big ? 4 : 2
    const r = big ? 2 : 1
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5
      disc(ctx, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), r, Math.sin(a) < -0.1 ? t.H : t.P)
      if (big) px(ctx, Math.round(cx + Math.cos(a) * (d + r)), Math.round(cy + Math.sin(a) * (d + r)), 1, 1, t.S)
    }
    disc(ctx, cx, cy, 1, POLLEN_LIGHT)
    px(ctx, cx, cy, 1, 1, t.S)
    if (big) {
      for (const [dx, dy] of [[-2, -1], [2, -1], [0, 2], [-1, 1], [1, 1]]) px(ctx, cx + dx, cy + dy, 1, 1, POLLEN_DARK)
    }
  },
  lotus(ctx, cx, cy, t, big) {
    // A side-on cup of pointed petals, the outer ones splaying out.
    const rows = big
      ? ['.....H.....', '....HPS....', '.H..HPS..S.', '.HH.HPS.SS.', '.HPHPPPSPS.', 'HHPPPPPPPSS', '.HPPPPPPPS.', '..SSSSSSS..', '...ggggg...']
      : ['..H..', '.HPS.', 'HHPSS', 'HPPPS', '.SSS.']
    drawMap(ctx, cx, cy, rows, mapPalette(t))
  },
  peony(ctx, cx, cy, t, big) {
    // A full, ruffled ball: scalloped rim and a ring of inner ruffles.
    const r = big ? 7 : 4
    disc(ctx, cx, cy, r, t.P)
    disc(ctx, cx + 1, cy + 1, r - 1, t.S)
    disc(ctx, cx, cy, r - 1, t.P)
    const rim = big ? 14 : 8
    for (let k = 0; k < rim; k++) {
      const a = (k / rim) * Math.PI * 2
      px(ctx, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1, Math.sin(a) < 0 ? t.H : t.S)
    }
    if (big) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.3
        px(ctx, Math.round(cx + Math.cos(a) * 3), Math.round(cy + Math.sin(a) * 3), 1, 1, k % 2 ? t.H : t.D)
      }
    }
    disc(ctx, cx, cy, big ? 1 : 0, t.H)
  },
  hibiscus(ctx, cx, cy, t, big) {
    // Five broad petals, a dark throat and a long stamen column.
    const d = big ? 4 : 2
    const r = big ? 3 : 2
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + 0.3 + (k * 2 * Math.PI) / 5
      disc(ctx, Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d), r, Math.sin(a) < -0.2 ? t.H : t.P)
      px(ctx, Math.round(cx + Math.cos(a) * (d + r)), Math.round(cy + Math.sin(a) * (d + r)), 1, 1, t.S)
    }
    disc(ctx, cx, cy, big ? 2 : 1, t.D)
    const n = big ? 6 : 3
    for (let i = 0; i < n; i++) px(ctx, cx + Math.floor(i / 2), cy - 1 - i, 1, 1, FILAMENT)
    px(ctx, cx + Math.floor(n / 2), cy - 1 - n, 2, 1, POLLEN_DARK)
  },
  carnation(ctx, cx, cy, t, big) {
    // A frilled fan on a green calyx.
    const rows = big
      ? ['.H.H.P.S.S.', 'HHPHPPSPSSS', '.HPPHPPSPS.', 'HPPHPPPSPPS', '.SPPPSPPPS.', '..SSPSPSS..', '....GGg....', '....GGg....', '....Gg.....']
      : ['H.P.S', 'HPPPS', '.PSP.', '..Gg.', '..Gg.']
    drawMap(ctx, cx, cy, rows, mapPalette(t))
  },
  iris(ctx, cx, cy, t, big) {
    // Three upright standards and three drooping falls with a yellow beard.
    const rows = big
      ? ['....HPS....', '....HPS....', '...HHPSS...', '.H.HHPSS.S.', 'HHH.YYY.SSS', 'HPPPPYPPPPS', '.HPPP.PPPS.', '..PPS.SPS..', '...S...S...']
      : ['..HPS..', '.HHPSS.', 'HH.Y.SS', 'HPPPPPS', '.PS.PS.']
    drawMap(ctx, cx, cy, rows, mapPalette(t))
  },
  cornflower(ctx, cx, cy, t, big) {
    // Spiky rays with forked tips around a dark centre.
    const n = big ? 10 : 7
    const len = big ? 6 : 3
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      for (let d = 2; d <= len; d++) {
        px(ctx, Math.round(cx + ca * d), Math.round(cy + sa * d), 1, 1, d >= len - 1 ? (sa < 0 ? t.H : t.P) : t.S)
      }
      if (big) {
        const tx = cx + ca * (len + 1)
        const ty = cy + sa * (len + 1)
        px(ctx, Math.round(tx - sa), Math.round(ty + ca), 1, 1, t.P)
        px(ctx, Math.round(tx + sa), Math.round(ty - ca), 1, 1, t.P)
      }
    }
    disc(ctx, cx, cy, big ? 2 : 1, t.D)
    px(ctx, cx - 1, cy - 1, 1, 1, t.S)
  },
  chamomile(ctx, cx, cy, t, big) {
    // Short petals swept back under a big domed yellow centre.
    const r = big ? 3 : 1
    const n = big ? 12 : 8
    const len = big ? 4 : 2
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      for (let d = 0; d < len; d++) {
        const x = cx + Math.cos(a) * (r + 1 + d)
        const y = cy + Math.sin(a) * (r + 1 + d) + d * 0.7
        px(ctx, Math.round(x), Math.round(y), 1, 1, d === len - 1 ? t.S : t.P)
      }
    }
    disc(ctx, cx, cy - 1, r, POLLEN)
    if (big) {
      disc(ctx, cx - 1, cy - 2, 1, POLLEN_LIGHT)
      px(ctx, cx + 1, cy + 1, 2, 1, POLLEN_DARK)
    }
  },
  marigold(ctx, cx, cy, t, big) {
    // A dense pom-pom: a checker of light and dark frills.
    const r = big ? 6 : 3
    disc(ctx, cx, cy, r, t.S)
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r - 1) continue
        if (((dx + dy) & 1) === 0) px(ctx, cx + dx, cy + dy, 1, 1, dy < 0 ? t.H : t.P)
      }
    }
    for (let k = 0; k < (big ? 12 : 8); k++) {
      const a = (k / (big ? 12 : 8)) * Math.PI * 2
      px(ctx, Math.round(cx + Math.cos(a) * (r + 1)), Math.round(cy + Math.sin(a) * (r + 1)), 1, 1, t.S)
    }
    disc(ctx, cx, cy, big ? 1 : 0, t.D)
  },
  lily(ctx, cx, cy, t, big) {
    // Six pointed petals in a star, spotted near the centre, with stamens.
    const len = big ? 7 : 4
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + Math.PI / 6 + (k * Math.PI) / 3
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      for (let d = 1; d <= len; d++) {
        const x = cx + ca * d
        const y = cy + sa * d
        px(ctx, Math.round(x), Math.round(y), 1, 1, d === len ? t.H : t.P)
        if (d < len * 0.65) px(ctx, Math.round(x - sa), Math.round(y + ca), 1, 1, t.S)
      }
      if (big) px(ctx, Math.round(cx + ca * 3), Math.round(cy + sa * 3), 1, 1, t.D)
    }
    if (big) {
      for (const [dx, dy] of [[-1, -2], [0, -3], [1, -2]]) {
        px(ctx, cx + dx, cy + dy + 1, 1, 1, FILAMENT)
        px(ctx, cx + dx, cy + dy, 1, 1, ANTHER)
      }
    }
    px(ctx, cx, cy, 1, 1, POLLEN_LIGHT)
  },
  orchid(ctx, cx, cy, t, big) {
    // Top sepal, two side petals, and a darker lip below a yellow throat.
    const rows = big
      ? ['....HPS....', '...HHPSS...', 'HHH.HPS.SSS', 'HHPPHPSPPSS', '.HHPPYPPSS.', '....DDD....', '...DHHHD...', '...DDDDD...', '....DDD....']
      : ['..HS..', 'HHPPSS', '.HYPS.', '..DD..', '.DHHD.', '..DD..']
    drawMap(ctx, cx, cy, rows, mapPalette(t))
  },
  bluebell(ctx, cx, cy, t, big) {
    // An arching stalk with bells hanging from it, alternating sides.
    const bell = ['.HP.', 'HPPS', 'HPPS', 'P.S.']
    const smallBell = ['.P.', 'HPS', 'P.S']
    if (!big) {
      for (const [dx, dy] of [[0, 1], [0, 0], [1, -1], [2, -1], [3, 0]]) px(ctx, cx + dx, cy + dy, 1, 1, STEM)
      drawMap(ctx, cx + 3, cy + 2, smallBell, t)
      return
    }
    for (let y = cy + 5; y >= cy - 2; y--) px(ctx, cx, y, 1, 1, STEM)
    for (const [dx, dy] of [[1, -3], [2, -3], [3, -3], [4, -2], [5, -1]]) px(ctx, cx + dx, cy + dy, 1, 1, STEM)
    drawMap(ctx, cx + 5, cy + 2, bell, t)
    px(ctx, cx - 1, cy - 1, 1, 1, STEM)
    drawMap(ctx, cx - 2, cy + 1, bell, t)
    px(ctx, cx + 1, cy + 3, 1, 1, STEM)
    drawMap(ctx, cx + 3, cy + 5, bell, t)
  },
  camellia(ctx, cx, cy, t, big) {
    // Six rounded, overlapping petals around a yellow stamen boss.
    const r = big ? 6 : 3
    const pr = big ? 3 : 2
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 - Math.PI / 2
      disc(ctx, Math.round(cx + Math.cos(a) * (r - pr)), Math.round(cy + Math.sin(a) * (r - pr)), pr, Math.sin(a) < -0.1 ? t.H : t.P)
    }
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * Math.PI * 2 - Math.PI / 2
      px(ctx, Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), 1, 1, t.S)
    }
    disc(ctx, cx, cy, big ? 2 : 1, POLLEN)
    if (big) {
      px(ctx, cx - 1, cy - 1, 1, 1, POLLEN_LIGHT)
      px(ctx, cx + 1, cy + 1, 1, 1, POLLEN_DARK)
    }
  },
}

// Stem from the feet up `h` px with a gentle curve; returns the top point.
function stem(ctx, cx, feet, h, curve, swayPx, lean) {
  let x = cx
  for (let i = 0; i < h; i++) {
    const frac = i / Math.max(1, h)
    const off = Math.round(Math.sin(frac * Math.PI) * curve) + (frac > 0.6 ? swayPx + lean : 0)
    x = cx + off
    px(ctx, x, feet - 2 - i, 1, 1, STEM)
    px(ctx, x + 1, feet - 2 - i, 1, 1, STEM_DARK)
  }
  return { x, y: feet - 2 - h }
}

function drawPlantArt(ctx, plant, tick, effect) {
  const feet = plant.y + plant.h - 1
  const cx = plant.x + 15
  const t = petalTones(plant.color, plant.thirsty)
  const lean = plant.thirsty ? 2 : 0
  const swayPx = !plant.thirsty && Math.floor(tick / 6) % 2 === 1 ? 1 : 0
  // A little hop when watered.
  const hop = effect?.kind === 'water' && effect.t > 0.55 && effect.t < 0.8 ? -1 : 0
  const species = HEADS[plant.flower] ? plant.flower : 'daisy'

  // Soil mound.
  px(ctx, cx - 6, feet, 14, 1, shade(SOIL, -0.2))
  px(ctx, cx - 4, feet - 1, 10, 1, SOIL)
  px(ctx, cx - 2, feet - 1, 3, 1, shade(SOIL, 0.15))

  if (plant.stage === 'seedling') {
    const top = stem(ctx, cx, feet + hop, 4, 0, 0, 0)
    px(ctx, top.x - 3, top.y - 1, 3, 1, LEAF_LIGHT)
    px(ctx, top.x - 2, top.y, 2, 1, LEAF)
    px(ctx, top.x + 2, top.y - 1, 3, 1, LEAF_LIGHT)
    px(ctx, top.x + 2, top.y, 2, 1, LEAF)
    return
  }

  if (species === 'lavender') {
    const stems = { sprout: 3, bloom: 5, flourish: 7 }[plant.stage]
    const h = { sprout: 12, bloom: 22, flourish: 28 }[plant.stage]
    for (let i = 0; i < stems; i++) {
      const spread = (i - (stems - 1) / 2) * 3.2
      const sh = Math.round(h - Math.abs(spread) * 0.9)
      for (let k = 0; k < sh; k++) {
        const frac = k / sh
        const x = Math.round(cx + spread * frac + (frac > 0.6 ? swayPx + lean : 0))
        px(ctx, x, feet - 2 - k + hop, 1, 1, k % 4 === 0 ? STEM_DARK : STEM)
      }
      const topX = Math.round(cx + spread + swayPx + lean)
      if (plant.stage === 'sprout') bud(ctx, topX, feet - 2 - sh + hop, t)
      else HEADS.lavender(ctx, topX, feet - 2 - Math.round(sh) + 2 + hop, t, plant.stage === 'flourish' || i === Math.floor(stems / 2))
    }
    basalLeaves(ctx, cx, feet, plant.stage === 'sprout' ? 4 : 7, plant.thirsty)
    return
  }

  const stemH = { sprout: 15, bloom: 24, flourish: 30 }[plant.stage] + (species === 'sunflower' ? 5 : 0)
  const top = stem(ctx, cx, feet + hop, stemH, plant.flip ? -1 : 1, swayPx, lean)

  if (plant.stage !== 'sprout') basalLeaves(ctx, cx, feet + hop, species === 'sunflower' ? 9 : 7, plant.thirsty)
  const leafCount = { sprout: 2, bloom: 4, flourish: 6 }[plant.stage]
  const leafLen = species === 'sunflower' ? 8 : 6
  for (let i = 0; i < leafCount; i++) {
    const y = feet - 4 - Math.round(((i + 0.6) / (leafCount + 1)) * stemH) + hop
    if (i % 2 === 0) leafShape(ctx, cx + 2, y, 1, leafLen, plant.thirsty)
    else leafShape(ctx, cx - 1, y, -1, leafLen, plant.thirsty)
  }

  if (plant.stage === 'sprout') {
    bud(ctx, top.x, top.y - 1, t)
    return
  }

  const headDrop = plant.thirsty ? 2 : 0
  if (plant.stage === 'flourish') {
    // Two side branches with smaller blooms, and a bud.
    const branch = (y, dir, reach, rise) => {
      for (let k = 1; k <= reach; k++) px(ctx, cx + (dir > 0 ? 1 : 0) + dir * k, y - Math.round(k * rise), 1, 1, STEM)
      return { x: cx + (dir > 0 ? 1 : 0) + dir * reach, y: y - Math.round(reach * rise) }
    }
    const side = [
      [feet - Math.round(stemH * 0.62) + hop, -1, 6, 0.8],
      [feet - Math.round(stemH * 0.78) + hop, 1, 6, 0.8],
      [feet - Math.round(stemH * 0.38) + hop, 1, 8, 0.5],
      [feet - Math.round(stemH * 0.3) + hop, -1, 8, 0.5],
    ]
    for (const [y, dir, reach, rise] of side) {
      const tip = branch(y, dir, reach, rise)
      HEADS[species](ctx, tip.x + swayPx, tip.y - 3 + headDrop, t, false)
    }
  }
  const headY = top.y - (species === 'sunflower' ? 8 : species === 'tulip' ? 4 : 6) + headDrop
  HEADS[species](ctx, top.x, headY, t, true)
}

// -- critters & effects ---------------------------------------------------------------

// Visitors come from scene.visitors (see gardenVisitors in plotScene.js).
const visiting = (scene, kind) => Boolean(scene.plant && scene.visitors?.includes(kind))

// Where the plant's main bloom sits, matching drawPlantArt's stem heights.
function plantHeadPoint(plant) {
  const feet = plant.y + plant.h - 1
  const stemH = { seedling: 4, sprout: 15, bloom: 24, flourish: 30 }[plant.stage] ?? 15
  return { cx: plant.x + 15, feet, headY: feet - 2 - stemH - 4 }
}

function drawButterflies(ctx, scene, tick) {
  if (!visiting(scene, 'butterfly')) return
  const count = scene.plant.stage === 'flourish' ? 2 : scene.plant.stage === 'bloom' ? 1 : 0
  const colors = ['#f6d36b', '#ffffff', '#f6b8cb']
  for (let i = 0; i < count; i++) {
    const phase = tick / 14 + i * 2.3
    const x = Math.round(scene.plant.x + 16 + Math.cos(phase) * (14 + i * 5))
    const y = Math.round(scene.plant.y + 10 + Math.sin(phase * 1.7) * 6 - i * 4)
    const open = tick % 4 < 2
    const c = colors[(i + hashSeed(scene.plant.color)) % colors.length]
    px(ctx, x, y, 1, 2, '#2b2620')
    if (open) {
      px(ctx, x - 2, y - 1, 2, 2, c)
      px(ctx, x + 1, y - 1, 2, 2, c)
    } else {
      px(ctx, x - 1, y - 1, 1, 2, c)
      px(ctx, x + 1, y - 1, 1, 2, c)
    }
  }
}

// A bee in a lazy figure-of-eight around the bloom.
function drawBee(ctx, scene, tick) {
  if (!visiting(scene, 'bee')) return
  const { cx, headY } = plantHeadPoint(scene.plant)
  const x = Math.round(cx + Math.cos(tick / 5) * 9)
  const y = Math.round(headY - 2 + Math.sin(tick / 2.5) * 3)
  px(ctx, x, y, 1, 1, '#f2c94c')
  px(ctx, x + 1, y, 1, 1, '#2b2620')
  px(ctx, x + 2, y, 1, 1, '#f2c94c')
  if (tick % 2 === 0) px(ctx, x + 1, y - 1, 1, 1, '#ffffff')
}

// A ladybird pottering back and forth on the soil by the stem.
function drawLadybird(ctx, scene, tick) {
  if (!visiting(scene, 'ladybird')) return
  const { cx, feet } = plantHeadPoint(scene.plant)
  const step = Math.floor(tick / 10) % 6
  const x = cx + 4 + (step < 3 ? step : 6 - step)
  const y = feet - 2
  const facingRight = step < 3
  px(ctx, x, y - 1, 3, 1, '#d13b2e')
  px(ctx, x, y, 3, 1, '#b52d22')
  px(ctx, x + 1, y - 1, 1, 1, '#2b2620')
  px(ctx, facingRight ? x + 3 : x - 1, y, 1, 1, '#2b2620')
}

// A snail crossing the front of the plot, leaving a faint trail. It turns up
// when the plot has been resting a while, and keeps it company.
function drawSnail(ctx, scene, tick) {
  if (!visiting(scene, 'snail')) return
  const x = 4 + (Math.floor(tick / 4) % 150)
  const y = PLOT.h - 3
  ctx.globalAlpha = 0.35
  px(ctx, x - 8, y, 8, 1, '#e8eef0')
  ctx.globalAlpha = 1
  px(ctx, x, y, 9, 1, '#c9b79c') // foot
  px(ctx, x + 6, y - 1, 3, 1, '#c9b79c') // head
  px(ctx, x + 6, y - 2, 1, 1, '#c9b79c') // eye stalks
  px(ctx, x + 8, y - 2, 1, 1, '#c9b79c')
  px(ctx, x + 6, y - 3, 1, 1, '#2b2620')
  px(ctx, x + 8, y - 3, 1, 1, '#2b2620')
  // Spiral shell resting on the foot.
  drawMap(ctx, x + 3, y - 2, ['.hSS.', 'hSddS', 'SdSdS', '.SSS.'], { S: '#a8743f', d: '#6e4523', h: '#d9a66a' })
}

function drawItemExtras(ctx, scene, op, tick) {
  if (op.itemKey === 'lantern' && (scene.band === 'night' || scene.band === 'dusk')) {
    ctx.globalAlpha = 0.22 + (tick % 8 < 4 ? 0.04 : 0)
    disc(ctx, op.x + 7, op.y + 15, 7, '#fbe7a0')
    ctx.globalAlpha = 0.35
    disc(ctx, op.x + 7, op.y + 15, 4, '#fbe7a0')
    ctx.globalAlpha = 1
  }
  if (op.itemKey === 'pond' && tick % 10 < 5) {
    px(ctx, op.x + 9 + (tick % 20 < 10 ? 0 : 6), op.y + 11, 3, 1, '#d6ecf8')
  }
  if (op.itemKey === 'beehive' && scene.band !== 'night' && scene.season !== 'winter') {
    for (let i = 0; i < 2; i++) {
      const a = tick / 5 + i * 3
      const x = Math.round(op.x + 8 + Math.cos(a) * 9)
      const y = Math.round(op.y + 3 + Math.sin(a * 1.3) * 4)
      px(ctx, x, y, 2, 1, '#f2c94c')
      px(ctx, x + 1, y, 1, 1, '#2b2620')
    }
  }
  if (op.itemKey === 'cat' && tick % 24 < 3) {
    // Tail flick.
    px(ctx, op.x + 13, op.y + 6, 1, 1, '#e58c3a')
    px(ctx, op.x + 14, op.y + 5, 1, 1, '#e58c3a')
  }
}

function drawWatering(ctx, scene, effect) {
  if (!effect || effect.kind !== 'water' || !scene.plant) return
  const p = scene.plant
  const t = effect.t
  const canX = p.x + 26
  const canY = p.y + 2
  if (t < 0.8) {
    // Tilted can, top-right of the plant.
    ctx.globalAlpha = t < 0.1 ? t * 10 : t > 0.7 ? (0.8 - t) * 10 : 1
    const rows = ['...nnn..', '..n...n.', 'bbBBBBn.', '.bbBBBBn', '..bBBBBn', '...nnnnn']
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]
        if (ch !== '.') px(ctx, canX + x, canY + y, 1, 1, { n: '#3f6f99', b: '#6fa8d6', B: '#a9d3ee' }[ch])
      }
    })
    ctx.globalAlpha = 1
    // Droplets falling from the spout onto the plant.
    if (t > 0.12 && t < 0.75) {
      for (let i = 0; i < 6; i++) {
        const d = ((t * 60 + i * 7) % 30)
        px(ctx, canX - 1 - Math.round(d * 0.25) - (i % 2), canY + 3 + d, 1, 2, '#8cc6ef')
      }
    }
  }
  if (t > 0.6) {
    // Sparkles around the bloom.
    const s = (t - 0.6) / 0.4
    ctx.globalAlpha = 1 - s
    const pts = [[-10, 4], [12, 2], [-6, -6], [8, -8], [0, -12]]
    for (const [dx, dy] of pts) {
      const x = p.x + 15 + dx
      const y = p.y + 14 + dy - Math.round(s * 4)
      px(ctx, x, y - 1, 1, 3, '#fbe7a0')
      px(ctx, x - 1, y, 3, 1, '#fbe7a0')
      px(ctx, x, y, 1, 1, '#ffffff')
    }
    ctx.globalAlpha = 1
  }
}

// -- items -----------------------------------------------------------------------------

function drawItemArt(ctx, op) {
  const name = op.key.replace(/^item_/, '')
  const rows = ITEM_ART[name]
  if (!rows) {
    const c = SPRITES[op.key]?.ph || '#a39a8a'
    px(ctx, op.x + 1, op.y + 1, op.w - 2, op.h - 2, c)
    return
  }
  // Tinted items (the reading stack) take their cover colour from the plot's
  // language.
  const extra = op.tint
    ? { L: op.tint, D: shade(op.tint, -0.3), E: shade(op.tint, 0.3) }
    : null
  for (const [x, y, color] of mapPixels(rows, op.h, extra)) {
    const dx = op.flip ? op.w - 1 - x : x
    px(ctx, op.x + dx, op.y + y, 1, 1, color)
  }
}

function drawSpriteOp(ctx, op, img) {
  if (op.flip) {
    ctx.save()
    ctx.translate(op.x + op.w, op.y)
    ctx.scale(-1, 1)
    ctx.drawImage(img, 0, 0)
    ctx.restore()
  } else {
    ctx.drawImage(img, op.x, op.y)
  }
}

// Soft contact shadow so items sit on the grass instead of floating.
function contactShadow(ctx, op) {
  ctx.globalAlpha = 0.18
  px(ctx, op.x + 2, op.y + op.h - 1, op.w - 4, 1, '#1b211d')
  ctx.globalAlpha = 1
}

// -- public ----------------------------------------------------------------------------

export function spriteKeysFor(scene) {
  const keys = [`sky_${scene.band}`, `ground_${scene.season}`]
  for (const op of scene.ops) {
    keys.push(op.key)
    if (op.thirstyKey) keys.push(op.thirstyKey)
  }
  return keys
}

export function drawPlot(ctx, scene, { tick = 0, frame, highlight = null, effect = null } = {}) {
  if (frame != null && tick === 0) tick = frame * 6 // legacy 2-frame callers
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, PLOT.w, PLOT.h)
  drawBackdrop(ctx, scene, tick)

  for (const op of scene.ops) {
    if (op.kind === 'plant') {
      const thirstyImg = op.thirstyKey && getSprite(op.thirstyKey)
      const key = thirstyImg ? op.thirstyKey : op.key
      const img = thirstyImg || getSprite(op.key)
      if (img) drawSpriteOp(ctx, op, tintedSprite(key, img, op.color))
      else drawPlantArt(ctx, op, tick, effect)
    } else {
      contactShadow(ctx, op)
      const img = getSprite(op.key)
      if (img) drawSpriteOp(ctx, op, img)
      else drawItemArt(ctx, op)
      drawItemExtras(ctx, scene, op, tick)
    }
    if (highlight && highlight === op.id) {
      ctx.strokeStyle = '#f4d47a'
      ctx.lineWidth = 1
      ctx.strokeRect(op.x + 0.5, op.y + 0.5, op.w - 1, op.h - 1)
    }
  }

  drawSnail(ctx, scene, tick)
  drawLadybird(ctx, scene, tick)
  drawButterflies(ctx, scene, tick)
  drawBee(ctx, scene, tick)
  for (const f of scene.fireflies) {
    const on = Math.floor(tick / 4 + f.phase) % 2 === 0
    if (on) {
      ctx.globalAlpha = 0.35
      disc(ctx, f.x, f.y, 1, '#f6e58d')
      ctx.globalAlpha = 1
      px(ctx, f.x, f.y, 1, 1, '#fff8c0')
    }
  }
  drawWeather(ctx, scene, tick)
  drawWatering(ctx, scene, effect)
}

// Draw one item at the canvas origin, for tray/shop thumbnails. The canvas
// should be the item's logical size.
export function drawItemPreview(ctx, key) {
  ctx.imageSmoothingEnabled = false
  const size = SPRITES[key] || { w: 16, h: 16 }
  ctx.clearRect(0, 0, size.w, size.h)
  const img = getSprite(key)
  const op = { key, x: 0, y: 0, w: size.w, h: size.h, flip: false }
  if (img) drawSpriteOp(ctx, op, img)
  else drawItemArt(ctx, op)
}

// Draw just a plant (for the Style picker), on a transparent 32×48 canvas.
export function drawPlantPreview(ctx, { flower, color, stage = 'bloom' }) {
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, 32, 48)
  drawPlantArt(ctx, { x: 0, y: 0, w: 32, h: 48, stage, flower, color, thirsty: false, flip: false }, 0, null)
}
