import { describe, it, expect } from 'vitest'
import { tileFade, tileBands, tilePixels, EMPTY_TILE, STITCH, quiltPatches } from './tileArt.js'

const COLORS = { de: '#3366e0', fr: '#5848e0', bn: '#d63447' }
const colorFor = (id) => COLORS[id]
const hexOk = (c) => /^#[0-9a-f]{6}$/.test(c)

describe('tileFade', () => {
  it('pales quiet days and keeps long days full colour', () => {
    expect(tileFade(0)).toBe(1)
    expect(tileFade(10)).toBeGreaterThan(tileFade(30))
    expect(tileFade(30)).toBeGreaterThan(tileFade(60))
    expect(tileFade(120)).toBe(0)
  })
})

describe('tileBands', () => {
  it('orders languages by minutes, largest first, with shares', () => {
    const bands = tileBands({ fr: 20, de: 60 }, colorFor)
    expect(bands.map((b) => b.color)).toEqual([COLORS.de, COLORS.fr])
    expect(bands[0].share).toBeCloseTo(0.75)
  })
  it('is empty with no minutes', () => {
    expect(tileBands({}, colorFor)).toEqual([])
    expect(tileBands({ de: 0 }, colorFor)).toEqual([])
  })
})

describe('tilePixels', () => {
  it('returns size x size hex colours', () => {
    for (const size of [6, 12, 16]) {
      const rows = tilePixels({ bands: tileBands({ de: 40, bn: 20 }, colorFor), minutes: 60, size, streak: true })
      expect(rows).toHaveLength(size)
      rows.forEach((r) => { expect(r).toHaveLength(size); r.forEach((c) => expect(hexOk(c)).toBe(true)) })
    }
  })

  it('draws an empty day as the plain empty tile', () => {
    const rows = tilePixels({ bands: [], minutes: 0, size: 16 })
    expect(rows[5][5]).toBe(EMPTY_TILE)
  })

  it('draws one language as a flat tile', () => {
    const rows = tilePixels({ bands: tileBands({ de: 120 }, colorFor), minutes: 120, size: 16 })
    expect(rows[3][3]).toBe(COLORS.de)
    expect(rows[12][8]).toBe(COLORS.de)
  })

  it('draws a two-language day as a diagonal quilt with stitched seams', () => {
    const rows = tilePixels({ bands: tileBands({ de: 70, bn: 50 }, colorFor), minutes: 120, size: 16 })
    expect(rows[2][2]).toBe(COLORS.de) // top-left patch: main language
    expect(rows[11][11]).toBe(COLORS.de) // bottom-right: its second patch
    expect(rows[2][10]).toBe(COLORS.bn) // top-right
    expect(rows[10][3]).toBe(COLORS.bn) // bottom-left
    expect(rows[7][1]).toBe(STITCH)
    expect(rows[1][7]).toBe(STITCH)
  })

  it('leaves the stitches off tiny tiles', () => {
    const rows = tilePixels({ bands: tileBands({ de: 70, bn: 50 }, colorFor), minutes: 120, size: 6 })
    expect(rows.flat()).not.toContain(STITCH)
  })

  it('pales the colour on a quiet day', () => {
    const quiet = tilePixels({ bands: tileBands({ de: 10 }, colorFor), minutes: 10, size: 16 })
    const busy = tilePixels({ bands: tileBands({ de: 120 }, colorFor), minutes: 120, size: 16 })
    expect(busy[6][6]).toBe(COLORS.de)
    expect(quiet[6][6]).not.toBe(COLORS.de)
  })

  it('adds a gold sparkle only on streak days', () => {
    const args = { bands: tileBands({ de: 60 }, colorFor), minutes: 60, size: 16 }
    const plain = tilePixels(args)
    const streak = tilePixels({ ...args, streak: true })
    expect(streak[2][13]).not.toBe(plain[2][13])
    expect(streak[1][13]).toBe('#d8b65c')
  })
})

describe('quiltPatches', () => {
  const b = (shares) => shares.map((share, i) => ({ color: `#00000${i}`, share }))
  it('gives every language at least one of the four patches', () => {
    expect(quiltPatches(b([0.9, 0.05, 0.05]))).toEqual(['#000000', '#000000', '#000001', '#000002'])
  })
  it('splits an even day two and two', () => {
    expect(quiltPatches(b([0.5, 0.5]))).toEqual(['#000000', '#000000', '#000001', '#000001'])
  })
  it('keeps the top four languages', () => {
    expect(quiltPatches(b([0.3, 0.25, 0.2, 0.15, 0.1]))).toEqual(['#000000', '#000001', '#000002', '#000003'])
  })
})
