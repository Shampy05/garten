// Garden plots: pure placement + shop rules.
//
// The server (supabase/migrations/20261208000000_garden_plots.sql) is the
// authority on prices, unlocks and balances; garden_state() returns the
// progress counters. This module only *compares* against them for display
// ("3 more days to unlock") and validates placement on the client grid.

import { PLOT, plantCells } from './plotScene.js'
import { spriteSize } from './spriteAtlas.js'

// -- placement -------------------------------------------------------------------

export function footprintW(itemKey) {
  return Math.max(1, Math.round(spriteSize('item_' + itemKey).w / PLOT.tile))
}

function cellsOf(itemKey, x, y) {
  return Array.from({ length: footprintW(itemKey) }, (_, i) => ({ x: x + i, y }))
}

// The placed item (in this language's plot) covering cell (x, y), or null.
export function itemAt(items, languageId, x, y) {
  return items.find((it) =>
    it.languageId === languageId &&
    it.x != null &&
    it.y === y &&
    x >= it.x && x < it.x + footprintW(it.itemKey)
  ) || null
}

export function isPlantCell(x, y) {
  return plantCells().some((c) => c.x === x && c.y === y)
}

// Can `itemKey` (optionally an existing item `itemId` being moved) sit with
// its left edge at (x, y) in this language's plot?
export function canPlace(items, { languageId, itemKey, itemId = null, x, y }) {
  if (y < 0 || y >= PLOT.rows || x < 0) return false
  const cells = cellsOf(itemKey, x, y)
  if (cells.some((c) => c.x >= PLOT.cols)) return false
  return cells.every((c) => {
    if (isPlantCell(c.x, c.y)) return false
    const other = itemAt(items, languageId, c.x, c.y)
    return !other || other.id === itemId
  })
}

export const trayItems = (items) => items.filter((it) => !it.languageId)

// -- shop -----------------------------------------------------------------------------

const UNLOCK_COPY = {
  days_practiced: { unit: (n) => `${n} day${n === 1 ? '' : 's'} practiced`, more: (n) => `${n} more day${n === 1 ? '' : 's'}`, left: (n) => `${n} to go` },
  max_lang_hours: { unit: (n) => `${n}h in one language`, more: (n) => `${n}h more in one language`, left: (n) => `${n}h to go` },
  books_finished: { unit: (n) => `${n} finished book${n === 1 ? '' : 's'}`, more: (n) => `${n} more book${n === 1 ? '' : 's'}`, left: (n) => `${n} to go` },
  words_reviewed: { unit: (n) => `${n} word reviews`, more: (n) => `${n} more review${n === 1 ? '' : 's'}`, left: (n) => `${n} to go` },
}

// `label` is the calm line the shop shows on a locked item: what unlocks it
// and how far is left, as plain information ("Unlocks at 14 days practiced · 3 to go").
export function unlockStatus(entry, progress = {}) {
  if (!entry.unlockKind) return { unlocked: true, fraction: 1, need: '', remaining: '', label: '' }
  const have = Number(progress[entry.unlockKind] || 0)
  const target = entry.unlockValue
  const copy = UNLOCK_COPY[entry.unlockKind]
  const left = Math.max(0, Math.ceil(target - have))
  return {
    unlocked: have >= target,
    fraction: target > 0 ? Math.min(1, have / target) : 1,
    need: copy ? copy.unit(target) : '',
    remaining: copy && left > 0 ? copy.more(left) : '',
    label: copy && left > 0 ? `Unlocks at ${copy.unit(target)} · ${copy.left(left)}` : '',
  }
}

const GIFT_COPY = {
  first_session: 'your first session',
  days_7: '7 days practiced',
  days_30: '30 days practiced',
  first_book: 'your first finished book',
  first_bloom: 'your first bloom',
}

export function giftLabel(giftOn) {
  return GIFT_COPY[giftOn] ? `Gift for ${GIFT_COPY[giftOn]}` : 'Gift'
}

// One of: 'gift' (not sold), 'locked', 'short' (unlocked but can't afford), 'buy'.
export function shopState(entry, progress = {}, balance = 0) {
  if (entry.price == null) return 'gift'
  if (!unlockStatus(entry, progress).unlocked) return 'locked'
  return balance >= entry.price ? 'buy' : 'short'
}

// Server error codes from buy_garden_item → gentle copy.
export function buyErrorMessage(message = '') {
  if (message.includes('insufficient_seeds')) return 'Not enough seeds yet.'
  if (message.includes('locked')) return 'That one is still locked.'
  if (message.includes('not_for_sale')) return 'That one is a gift, not for sale.'
  return 'Could not buy that — try again.'
}

// -- refunds ---------------------------------------------------------------------------

// A shop item that has never been placed can go back for its full price.
// Gifts cost nothing, so they never can. The server (refund_garden_item) is
// the authority; this only decides whether to offer the button.
export function isRefundable(item) {
  return !!item && item.source === 'shop' && !item.firstPlacedAt && !item.languageId
}

export function refundErrorMessage(message = '') {
  if (message.includes('already_placed')) return 'That one has been in a plot, so it stays.'
  if (message.includes('not_refundable')) return 'Gifts can’t be returned.'
  return 'Could not return that — try again.'
}

// -- catalog + balance display -----------------------------------------------------------

export const NEW_ITEM_DAYS = 14

// "New" tag for items added to the catalog in the last NEW_ITEM_DAYS days.
export function isNewItem(entry, now = new Date()) {
  if (!entry?.addedAt) return false
  const added = new Date(entry.addedAt).getTime()
  if (Number.isNaN(added)) return false
  const age = now.getTime() - added
  return age >= 0 && age < NEW_ITEM_DAYS * 86400000
}

// The balance as shown: a true minus sign when below zero, never hidden.
export function formatSeeds(balance) {
  const n = Number(balance) || 0
  return n < 0 ? `\u2212${Math.abs(n)}` : String(n)
}

// One neutral line for a balance below zero (removed sessions took back
// seeds that were already spent), or '' when there's nothing to explain.
export function balanceNote(balance) {
  return Number(balance) < 0
    ? 'Some sessions were removed, so your balance is below zero. New practice brings it back.'
    : ''
}
