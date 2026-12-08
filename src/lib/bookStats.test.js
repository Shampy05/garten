import { describe, it, expect } from 'vitest'
import {
  bookLanguageCode, languageForBook, currentBooks, pagesReadFor, wordsPerPage,
  previousRate, easeLine, dueWordIdsFromBook, finishedCountByLanguage, finishedCountFromCodes, parsePageInput,
} from './bookStats.js'

const book = (id, record = {}, extra = {}) => ({
  id, title: id.toUpperCase(), languageCode: 'es', ...extra,
  record: { status: 'reading', targetLanguage: 'es', currentPage: 0, totalPages: 200, ...record },
})
const word = (id, sourceBookId, dueDate = '2026-12-31') => ({ id, sourceBookId, dueDate })
const words = (n, bookId, dueDate) => Array.from({ length: n }, (_, i) => word(`${bookId}-${i}`, bookId, dueDate))

const langs = [
  { id: 'l-es', name: 'Spanish' },
  { id: 'l-de', name: 'German' },
]

describe('book language', () => {
  it('prefers the record target language over edition metadata', () => {
    expect(bookLanguageCode(book('a', { targetLanguage: 'de' }))).toBe('de')
    expect(bookLanguageCode({ languageCode: 'fr', record: {} })).toBe('fr')
    expect(bookLanguageCode(null)).toBeNull()
  })
  it('maps to the tracked language by name', () => {
    expect(languageForBook(book('a'), langs)?.id).toBe('l-es')
    expect(languageForBook(book('a', { targetLanguage: 'ja' }), langs)).toBeNull()
  })
})

describe('currentBooks', () => {
  it('keeps reading books only, newest started first when nothing else is known', () => {
    const list = [
      book('old', { startedAt: '2026-01-01' }),
      book('done', { status: 'read' }),
      book('new', { startedAt: '2026-06-01' }),
      book('queued', { status: 'want_to_read' }),
    ]
    expect(currentBooks(list).map((b) => b.id)).toEqual(['new', 'old'])
  })

  it('puts the most recently updated book first', () => {
    const list = [
      book('a', { startedAt: '2026-06-01', updatedAt: '2026-06-02T10:00:00Z' }),
      book('b', { startedAt: '2026-01-01', updatedAt: '2026-11-30T08:00:00Z' }),
      book('c', { startedAt: '2026-03-01', updatedAt: '2026-03-01T08:00:00Z' }),
    ]
    expect(currentBooks(list).map((x) => x.id)).toEqual(['b', 'a', 'c'])
    // Logging pages in c today moves it to the top.
    const progress = [{ bookId: 'c', date: '2026-12-07', createdAt: '2026-12-07T09:00:00Z' }]
    expect(currentBooks(list, progress).map((x) => x.id)).toEqual(['c', 'b', 'a'])
  })
})

describe('pagesReadFor', () => {
  it('uses the current page, else summed progress', () => {
    expect(pagesReadFor(book('a', { currentPage: 40 }))).toBe(40)
    const progress = [{ bookId: 'a', pagesRead: 10 }, { bookId: 'a', pagesRead: 5 }, { bookId: 'b', pagesRead: 99 }]
    expect(pagesReadFor(book('a'), progress)).toBe(15)
  })
})

describe('wordsPerPage', () => {
  it('divides words captured from the book by pages read', () => {
    expect(wordsPerPage(book('a', { currentPage: 50 }), { words: words(10, 'a') })).toBeCloseTo(0.2)
  })
  it('is null with too few pages or no words', () => {
    expect(wordsPerPage(book('a', { currentPage: 4 }), { words: words(3, 'a') })).toBeNull()
    expect(wordsPerPage(book('a', { currentPage: 80 }), { words: words(3, 'b') })).toBeNull()
  })
})

describe('previousRate / easeLine', () => {
  const finished = [
    book('first', { status: 'read', currentPage: 100, finishedAt: '2026-03-01' }),
    book('second', { status: 'read', currentPage: 100, finishedAt: '2026-05-01' }),
    book('german', { status: 'read', targetLanguage: 'de', currentPage: 100, finishedAt: '2026-06-01' }),
    book('nowords', { status: 'read', currentPage: 100, finishedAt: '2026-06-02' }),
  ]
  const current = book('now', { currentPage: 50 })
  const all = [...finished, current]
  const data = { words: [...words(60, 'first'), ...words(40, 'second'), ...words(90, 'german'), ...words(5, 'now')] }

  it('compares with the latest earlier book in the same language that has a rate', () => {
    const prev = previousRate(current, all, data)
    expect(prev.book.id).toBe('second')
    expect(prev.rate).toBeCloseTo(0.4)
  })
  it('reads as one line', () => {
    expect(easeLine(current, all, data)).toBe('0.1 new words/page · was 0.4 in SECOND')
    expect(easeLine(current, [current], data)).toBe('0.1 new words/page')
    expect(easeLine(book('x', { currentPage: 50 }), all, data)).toBe('')
  })
})

describe('dueWordIdsFromBook', () => {
  it('returns only due words captured from that book', () => {
    const list = [word('a1', 'a', '2026-07-01'), word('a2', 'a', '2026-08-01'), word('b1', 'b', '2026-07-01')]
    expect(dueWordIdsFromBook(list, 'a', '2026-07-10')).toEqual(['a1'])
  })
})

describe('finished counts', () => {
  it('counts finished books per tracked language', () => {
    const list = [
      book('a', { status: 'read' }),
      book('b', { status: 'read' }),
      book('c', { status: 'read', targetLanguage: 'de' }),
      book('d', { status: 'reading' }),
      book('e', { status: 'read', targetLanguage: 'ja' }),
    ]
    expect(finishedCountByLanguage(list, langs)).toEqual({ 'l-es': 2, 'l-de': 1 })
  })
  it('maps a friend\'s per-code counts onto their languages', () => {
    expect(finishedCountFromCodes([{ code: 'es', count: 3 }, { code: 'ja', count: 1 }], langs)).toEqual({ 'l-es': 3 })
  })
})

describe('parsePageInput', () => {
  it('reads a plain page number', () => {
    expect(parsePageInput('140', 217)).toBe(140)
    expect(parsePageInput(' p. 140 ', 217)).toBe(140)
  })
  it('turns a percentage into a page of the total', () => {
    expect(parsePageInput('60%', 217)).toBe(130)
    expect(parsePageInput('100 %', 217)).toBe(217)
    expect(parsePageInput('12.5%', 200)).toBe(25)
  })
  it('clamps to the book and rejects nonsense', () => {
    expect(parsePageInput('400', 217)).toBe(217)
    expect(parsePageInput('0', 217)).toBe(0)
    expect(parsePageInput('', 217)).toBeNull()
    expect(parsePageInput('abc', 217)).toBeNull()
    expect(parsePageInput('-3', 217)).toBeNull()
  })
  it('needs a total for a percentage, not for a page', () => {
    expect(parsePageInput('50%', 0)).toBeNull()
    expect(parsePageInput('88', 0)).toBe(88)
  })
})
