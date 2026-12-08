// Reading as study: pure helpers for books that live inside the log flow
// (no Library tab). Everything here derives from data already in memory —
// saved books (useBooks), reading_progress rows, vocab words — so there are
// no new reads. Tested in bookStats.test.js.

import { codeForName } from './bookLanguages.js'
import { isDue } from './srs.js'

// Below this many pages a words-per-page figure is noise.
export const MIN_PAGES_FOR_RATE = 5

// A book's language as an ISO 639-1 code (the reading record's target
// language wins over the edition's metadata language).
export function bookLanguageCode(book) {
  return book?.record?.targetLanguage || book?.languageCode || null
}

// The tracked Garten language a book belongs to, or null.
export function languageForBook(book, languages = []) {
  const code = bookLanguageCode(book)
  if (!code) return null
  return languages.find((l) => codeForName(l.name) === code) || null
}

// When a book was last moved along: its newest logged pages, its record's
// last update, or the day it was started, whichever is latest. ISO strings,
// so a plain string compare orders them.
export function lastTouched(book, progress = []) {
  let latest = String(book?.record?.updatedAt || book?.record?.startedAt || '')
  for (const r of progress) {
    if (r.bookId !== book?.id) continue
    const at = String(r.createdAt || r.date || '')
    if (at > latest) latest = at
  }
  return latest
}

// Books being read now, most recently updated first.
export function currentBooks(books = [], progress = []) {
  return books
    .filter((b) => b?.record?.status === 'reading')
    .map((b) => ({ b, at: lastTouched(b, progress) }))
    .sort((x, y) => y.at.localeCompare(x.at))
    .map(({ b }) => b)
}

// Pages read in a book so far: the current page when known, otherwise the
// sum of its logged progress.
export function pagesReadFor(book, progress = []) {
  const current = Number(book?.record?.currentPage) || 0
  if (current > 0) return current
  return progress
    .filter((r) => r.bookId === book?.id)
    .reduce((sum, r) => sum + (Number(r.pagesRead) || 0), 0)
}

export function wordsFromBook(words = [], bookId) {
  if (!bookId) return []
  return words.filter((w) => w.sourceBookId === bookId)
}

// New words met per page: words captured from the book ÷ pages read.
// Null until there's enough reading (and at least one word) to mean anything.
export function wordsPerPage(book, { words = [], progress = [] } = {}) {
  const pages = pagesReadFor(book, progress)
  const count = wordsFromBook(words, book?.id).length
  if (pages < MIN_PAGES_FOR_RATE || count === 0) return null
  return count / pages
}

// The most recently finished earlier book in the same language that has a
// words-per-page figure, for "was 6.2 in {title}". Null when there isn't one.
export function previousRate(book, books = [], data = {}) {
  const code = bookLanguageCode(book)
  const earlier = books
    .filter((b) => b.id !== book?.id && b?.record?.status === 'read' && bookLanguageCode(b) === code)
    .sort((a, b) => String(b.record.finishedAt || '').localeCompare(String(a.record.finishedAt || '')))
  for (const b of earlier) {
    const rate = wordsPerPage(b, data)
    if (rate != null) return { book: b, rate }
  }
  return null
}

// One line for a book's reading ease, e.g. "2.1 new words/page · was 6.2 in
// Momo". Empty when there's no figure yet.
export function easeLine(book, books = [], data = {}) {
  const rate = wordsPerPage(book, data)
  if (rate == null) return ''
  const prev = previousRate(book, books, data)
  const now = `${rate.toFixed(1)} new words/page`
  return prev ? `${now} · was ${prev.rate.toFixed(1)} in ${prev.book.title}` : now
}

// Ids of this book's words that are due for review today.
export function dueWordIdsFromBook(words = [], bookId, today) {
  return wordsFromBook(words, bookId)
    .filter((w) => isDue(w, today))
    .map((w) => w.id)
}

// Finished books per tracked language id, for the plot's reading stack.
export function finishedCountByLanguage(books = [], languages = []) {
  const out = {}
  for (const b of books) {
    if (b?.record?.status !== 'read') continue
    const lang = languageForBook(b, languages)
    if (lang) out[lang.id] = (out[lang.id] || 0) + 1
  }
  return out
}

// Same, from a friend's per-code counts ({ code, count }[] from friend_garden)
// mapped onto their languages.
export function finishedCountFromCodes(counts = [], languages = []) {
  const out = {}
  for (const { code, count } of counts) {
    const lang = languages.find((l) => codeForName(l.name) === code)
    if (lang) out[lang.id] = (out[lang.id] || 0) + (Number(count) || 0)
  }
  return out
}

// What the Reading card's page counter accepts when you correct it: a page
// ("140", "p. 140") or how far through you are ("60%", as an e-reader shows
// it). Clamped to the book; null when it isn't a number or a percentage has
// no page count to apply to.
export function parsePageInput(text, total = 0) {
  const m = String(text ?? '').trim().match(/^(?:p\.?\s*)?(\d+(?:[.,]\d+)?)\s*(%?)$/i)
  if (!m) return null
  const n = Number(m[1].replace(',', '.'))
  const max = Number(total) > 0 ? Number(total) : Infinity
  if (m[2]) return Number.isFinite(max) ? Math.min(max, Math.round((n / 100) * max)) : null
  return Math.min(max, Math.round(n))
}
