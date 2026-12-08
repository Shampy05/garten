import { describe, it, expect } from 'vitest'
import {
  footprintW, itemAt, canPlace, isPlantCell, trayItems,
  unlockStatus, shopState, giftLabel, buyErrorMessage,
  isRefundable, refundErrorMessage, isNewItem, NEW_ITEM_DAYS, formatSeeds, balanceNote,
} from './gardenEconomy.js'

const item = (id, itemKey, languageId, x, y) => ({ id, itemKey, languageId, x, y, flipped: false })

describe('footprint + itemAt', () => {
  it('derives footprint width from the sprite manifest', () => {
    expect(footprintW('fence')).toBe(1)
    expect(footprintW('bench')).toBe(2)
    expect(footprintW('unknown-thing')).toBe(1)
  })
  it('finds an item by any cell it covers, scoped to the plot', () => {
    const items = [item('b', 'bench', 'fr', 2, 0), item('f', 'fence', 'de', 3, 0)]
    expect(itemAt(items, 'fr', 2, 0)?.id).toBe('b')
    expect(itemAt(items, 'fr', 3, 0)?.id).toBe('b')
    expect(itemAt(items, 'fr', 4, 0)).toBeNull()
    expect(itemAt(items, 'de', 2, 0)).toBeNull()
  })
  it('ignores tray items', () => {
    expect(itemAt([item('t', 'fence', null, null, null)], null, 0, 0)).toBeNull()
  })
})

describe('canPlace', () => {
  const base = { languageId: 'fr', itemKey: 'fence' }
  it('rejects the plant cells', () => {
    expect(isPlantCell(4, 1)).toBe(true)
    expect(canPlace([], { ...base, x: 4, y: 1 })).toBe(false)
    expect(canPlace([], { ...base, itemKey: 'bench', x: 3, y: 1 })).toBe(false) // right half hits the plant
    expect(canPlace([], { ...base, x: 4, y: 0 })).toBe(true)
  })
  it('rejects out-of-bounds and overflowing footprints', () => {
    expect(canPlace([], { ...base, x: -1, y: 0 })).toBe(false)
    expect(canPlace([], { ...base, x: 0, y: 3 })).toBe(false)
    expect(canPlace([], { ...base, itemKey: 'bench', x: 9, y: 0 })).toBe(false)
    expect(canPlace([], { ...base, itemKey: 'bench', x: 8, y: 0 })).toBe(true)
  })
  it('rejects overlap with another item in the same plot only', () => {
    const items = [item('b', 'bench', 'fr', 0, 2), item('x', 'pond', 'de', 0, 0)]
    expect(canPlace(items, { ...base, x: 1, y: 2 })).toBe(false)
    expect(canPlace(items, { ...base, x: 0, y: 0 })).toBe(true)
  })
  it('lets an item move onto cells it already occupies', () => {
    const items = [item('b', 'bench', 'fr', 0, 2)]
    expect(canPlace(items, { ...base, itemKey: 'bench', itemId: 'b', x: 1, y: 2 })).toBe(true)
    expect(canPlace(items, { ...base, itemKey: 'bench', itemId: 'other', x: 1, y: 2 })).toBe(false)
  })
  it('trayItems are the unplaced ones', () => {
    expect(trayItems([item('a', 'fence', null, null, null), item('b', 'fence', 'fr', 0, 0)]).map((i) => i.id)).toEqual(['a'])
  })
})

describe('shop', () => {
  const bench = { key: 'bench', price: 80, unlockKind: 'days_practiced', unlockValue: 7 }
  const fence = { key: 'fence', price: 25, unlockKind: null, unlockValue: 0 }
  const signpost = { key: 'signpost', price: null, giftOn: 'days_7' }

  it('describes unlock progress', () => {
    expect(unlockStatus(bench, { days_practiced: 4 })).toMatchObject({
      unlocked: false, need: '7 days practiced', remaining: '3 more days',
    })
    expect(unlockStatus(bench, { days_practiced: 4 }).fraction).toBeCloseTo(4 / 7)
    expect(unlockStatus(bench, { days_practiced: 6 }).remaining).toBe('1 more day')
    expect(unlockStatus(bench, { days_practiced: 9 })).toMatchObject({ unlocked: true, remaining: '', label: '' })
    expect(unlockStatus(bench, { days_practiced: 4 }).label).toBe('Unlocks at 7 days practiced · 3 to go')
    expect(unlockStatus(fence, {})).toMatchObject({ unlocked: true })
  })
  it('rounds fractional hour progress up', () => {
    const pond = { price: 150, unlockKind: 'max_lang_hours', unlockValue: 25 }
    expect(unlockStatus(pond, { max_lang_hours: 23.4 }).remaining).toBe('2h more in one language')
    expect(unlockStatus(pond, { max_lang_hours: 23.4 }).label).toBe('Unlocks at 25h in one language · 2h to go')
  })
  it('classifies shop state', () => {
    expect(shopState(signpost, {}, 999)).toBe('gift')
    expect(shopState(bench, { days_practiced: 2 }, 999)).toBe('locked')
    expect(shopState(bench, { days_practiced: 7 }, 79)).toBe('short')
    expect(shopState(bench, { days_practiced: 7 }, 80)).toBe('buy')
  })
  it('labels gifts and maps server errors', () => {
    expect(giftLabel('days_7')).toBe('Gift for 7 days practiced')
    expect(buyErrorMessage('insufficient_seeds')).toBe('Not enough seeds yet.')
    expect(buyErrorMessage('something else')).toMatch(/try again/)
  })
})

describe('refunds', () => {
  const bought = { id: 'a', source: 'shop', languageId: null, firstPlacedAt: null }
  it('offers a refund only for never-placed shop items', () => {
    expect(isRefundable(bought)).toBe(true)
    expect(isRefundable({ ...bought, firstPlacedAt: '2026-12-08T10:00:00Z' })).toBe(false)
    expect(isRefundable({ ...bought, languageId: 'fr' })).toBe(false)
    expect(isRefundable({ ...bought, source: 'gift' })).toBe(false)
    expect(isRefundable(null)).toBe(false)
  })
  it('maps refund errors to gentle copy', () => {
    expect(refundErrorMessage('already_placed')).toMatch(/stays/)
    expect(refundErrorMessage('not_refundable')).toMatch(/Gifts/)
    expect(refundErrorMessage('boom')).toMatch(/try again/)
  })
})

describe('catalog + balance display', () => {
  const now = new Date('2026-12-20T12:00:00Z')
  it('tags items added in the last two weeks as new', () => {
    expect(NEW_ITEM_DAYS).toBe(14)
    expect(isNewItem({ addedAt: '2026-12-19T00:00:00Z' }, now)).toBe(true)
    expect(isNewItem({ addedAt: '2026-12-06T12:00:01Z' }, now)).toBe(true)
    expect(isNewItem({ addedAt: '2026-12-06T12:00:00Z' }, now)).toBe(false)
    expect(isNewItem({ addedAt: '2026-12-01T00:00:00Z' }, now)).toBe(false)
    expect(isNewItem({ addedAt: null }, now)).toBe(false)
    expect(isNewItem({ addedAt: 'nonsense' }, now)).toBe(false)
  })
  it('shows a negative balance honestly, with one neutral line', () => {
    expect(formatSeeds(42)).toBe('42')
    expect(formatSeeds(0)).toBe('0')
    expect(formatSeeds(-24)).toBe('\u221224')
    expect(balanceNote(-24)).toMatch(/below zero/)
    expect(balanceNote(0)).toBe('')
    expect(balanceNote(10)).toBe('')
  })
})
