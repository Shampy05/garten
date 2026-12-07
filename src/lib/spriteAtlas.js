// Pixel sprite atlas for the per-language garden plots.
//
// The manifest below is the art contract: every sprite the plot renderer can
// ask for, its pixel size, and a placeholder colour. Artwork lives in
// public/sprites/garden/<key>.png. A missing PNG is not an error: the
// renderer draws a placeholder instead, so code and art can ship
// independently. Drop a correctly-sized PNG in and it replaces the
// placeholder on next load.
//
// Plant sprites use two MARKER colours (pure magenta = petal, pure cyan =
// centre). At draw time they are swapped for the language's own colour, so a
// single plant sheet serves every language.

// Relative to Vite's base ('./' for GitHub Pages), never root-absolute.
export const SPRITE_BASE = `${import.meta.env?.BASE_URL ?? './'}sprites/garden/`

export const MARKERS = {
  petal: [255, 0, 255],
  center: [0, 255, 255],
}

// w/h in logical plot pixels. `ph` = placeholder fill.
export const SPRITES = {
  // Backdrops (full width)
  sky_dawn: { w: 160, h: 48 },
  sky_day: { w: 160, h: 48 },
  sky_dusk: { w: 160, h: 48 },
  sky_night: { w: 160, h: 48 },
  ground_spring: { w: 160, h: 48 },
  ground_summer: { w: 160, h: 48 },
  ground_autumn: { w: 160, h: 48 },
  ground_winter: { w: 160, h: 48 },

  // Plant growth stages (marker-coloured). Optional `_thirsty` variants are
  // used when present (see plotScene.js), otherwise the normal stage shows.
  plant_seedling: { w: 32, h: 48 },
  plant_sprout: { w: 32, h: 48 },
  plant_bloom: { w: 32, h: 48 },
  plant_flourish: { w: 32, h: 48 },

  // Decorations. Keys match garden_catalog.key in the database.
  item_fence: { w: 16, h: 16, ph: '#a0785a' },
  item_path: { w: 16, h: 16, ph: '#b9b2a3' },
  item_flowerpot: { w: 16, h: 16, ph: '#c4774f' },
  item_mushrooms: { w: 16, h: 16, ph: '#c95f5f' },
  item_wateringcan: { w: 16, h: 16, ph: '#7d93a8' },
  item_beehive: { w: 16, h: 16, ph: '#d9b04c' },
  item_lantern: { w: 16, h: 32, ph: '#e8c76a' },
  item_birdhouse: { w: 16, h: 32, ph: '#8f6a4b' },
  item_signpost: { w: 16, h: 24, ph: '#9c7b5a' },
  item_scarecrow: { w: 16, h: 32, ph: '#c9a35c' },
  item_bookstack: { w: 16, h: 16, ph: '#b45f5f' },
  item_bench: { w: 32, h: 16, ph: '#8a6446' },
  item_pond: { w: 32, h: 16, ph: '#6fa3c0' },
  item_arch: { w: 32, h: 32, ph: '#d79aa8' },
  item_tree: { w: 32, h: 32, ph: '#5fa84d' },
  item_bush: { w: 16, h: 16, ph: '#5fa84d' },
  item_rock: { w: 16, h: 16, ph: '#a9a69c' },
  item_birdbath: { w: 16, h: 16, ph: '#cfccc2' },
  item_gnome: { w: 16, h: 16, ph: '#c8503f' },
  item_cat: { w: 16, h: 16, ph: '#e58c3a' },
  item_wheelbarrow: { w: 32, h: 16, ph: '#c8503f' },
  item_hedge: { w: 16, h: 16, ph: '#3d7a3a' },

  // Reading stack: drawn by the scene from finished books, not a catalog
  // item (no garden_catalog row). Tiers 1–4 by book count; tinted per
  // language, so a PNG here would lose the language colour.
  item_readstack1: { w: 16, h: 16, ph: '#b45f5f' },
  item_readstack2: { w: 16, h: 16, ph: '#b45f5f' },
  item_readstack3: { w: 16, h: 16, ph: '#b45f5f' },
  item_readstack4: { w: 16, h: 16, ph: '#b45f5f' },
}

export function spriteSize(key) {
  return SPRITES[key] || { w: 16, h: 16 }
}

// -- loading -------------------------------------------------------------------
//
// One shared cache across all plots. Each key resolves to an
// HTMLImageElement, or to null when the PNG is missing (404 / decode error),
// which tells the renderer to draw a placeholder.

const cache = new Map() // key -> { img: HTMLImageElement|null, promise }

export function getSprite(key) {
  const hit = cache.get(key)
  return hit ? hit.img : undefined // undefined = not yet loaded
}

export function loadSprite(key) {
  const hit = cache.get(key)
  if (hit) return hit.promise
  const entry = { img: undefined, promise: null }
  entry.promise = new Promise((resolve) => {
    const img = new Image()
    img.onload = () => { entry.img = img; resolve(img) }
    img.onerror = () => { entry.img = null; resolve(null) }
    img.src = SPRITE_BASE + key + '.png'
  })
  cache.set(key, entry)
  return entry.promise
}

export function loadSprites(keys) {
  return Promise.all([...new Set(keys)].map(loadSprite))
}

// -- marker colour swap ----------------------------------------------------------

export function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0')
  const n = parseInt(full.slice(0, 6), 16)
  if (Number.isNaN(n)) return [22, 163, 74]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// Mix toward black (amt < 0) or white (amt > 0). Used to derive the
// flower centre from the petal colour.
export function shadeRgb([r, g, b], amt) {
  const t = amt < 0 ? 0 : 255
  const p = Math.abs(amt)
  return [r, g, b].map((c) => Math.round(c + (t - c) * p))
}

// Pure pixel pass, exported for tests: swap marker pixels in an RGBA buffer.
export function swapMarkers(data, petalRgb, centerRgb) {
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    let to = null
    if (r === MARKERS.petal[0] && g === MARKERS.petal[1] && b === MARKERS.petal[2]) to = petalRgb
    else if (r === MARKERS.center[0] && g === MARKERS.center[1] && b === MARKERS.center[2]) to = centerRgb
    if (to) { data[i] = to[0]; data[i + 1] = to[1]; data[i + 2] = to[2] }
  }
  return data
}

const tintCache = new Map() // `${key}|${hex}` -> canvas

export function tintedSprite(key, img, hex) {
  const id = `${key}|${hex}`
  const hit = tintCache.get(id)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const ctx = c.getContext('2d')
  ctx.drawImage(img, 0, 0)
  const petal = hexToRgb(hex)
  const center = shadeRgb(petal, -0.35)
  const imgData = ctx.getImageData(0, 0, c.width, c.height)
  swapMarkers(imgData.data, petal, center)
  ctx.putImageData(imgData, 0, 0)
  tintCache.set(id, c)
  return c
}
