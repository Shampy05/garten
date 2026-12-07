// Pure data shaping for the Garden Almanac charts (components/almanac/).
// Entries are { languageId, date: 'YYYY-MM-DD', hours, minutes }.

const minsOf = (e) => (Number(e.hours) || 0) * 60 + (Number(e.minutes) || 0)

// Minutes per language, largest first: [{ languageId, minutes, share }].
export function languageShares(entries) {
  const byLang = new Map()
  for (const e of entries) {
    const m = minsOf(e)
    if (m <= 0) continue
    byLang.set(e.languageId, (byLang.get(e.languageId) || 0) + m)
  }
  const total = [...byLang.values()].reduce((a, b) => a + b, 0)
  return [...byLang.entries()]
    .map(([languageId, minutes]) => ({ languageId, minutes, share: total ? minutes / total : 0 }))
    .sort((a, b) => b.minutes - a.minutes)
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Average minutes per weekday over [start, end] ('YYYY-MM-DD'), counting a
// weekday with no practice as 0, split by language. Each day:
// { label, total, avg, activeDays, occurrences, byLang: [{ languageId, avg }] }
// with byLang in `order` (pass languages busiest-first so stacks are stable
// across days; languages missing from `order` go last).
export function weekdayRhythm(entries, start, end, order = []) {
  const totals = Array(7).fill(0)
  const langTotals = Array.from({ length: 7 }, () => new Map())
  const byDate = new Map()
  for (const e of entries) {
    if (e.date < start || e.date > end) continue
    const m = minsOf(e)
    byDate.set(e.date, (byDate.get(e.date) || 0) + m)
    const i = (new Date(e.date + 'T12:00:00').getDay() + 6) % 7
    totals[i] += m
    langTotals[i].set(e.languageId, (langTotals[i].get(e.languageId) || 0) + m)
  }
  const activeDays = Array(7).fill(0)
  for (const [date, m] of byDate) {
    if (m > 0) activeDays[(new Date(date + 'T12:00:00').getDay() + 6) % 7]++
  }
  const occurrences = Array(7).fill(0)
  const d = new Date(start + 'T12:00:00')
  const last = new Date(end + 'T12:00:00')
  while (d <= last) {
    occurrences[(d.getDay() + 6) % 7]++
    d.setDate(d.getDate() + 1)
  }
  const rank = new Map(order.map((id, i) => [id, i]))
  return WEEKDAYS.map((label, i) => {
    const n = occurrences[i]
    const byLang = [...langTotals[i].entries()]
      .filter(([, m]) => m > 0)
      .sort((a, b) => (rank.get(a[0]) ?? 1e9) - (rank.get(b[0]) ?? 1e9) || b[1] - a[1])
      .map(([languageId, m]) => ({ languageId, avg: n ? m / n : 0 }))
    return {
      label,
      total: totals[i],
      activeDays: activeDays[i],
      occurrences: n,
      avg: n ? totals[i] / n : 0,
      byLang,
    }
  })
}

// A "nice" axis maximum ≥ v (1, 2, 2.5, 5 × 10^n).
export function niceMax(v) {
  if (!(v > 0)) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}
