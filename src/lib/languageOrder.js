// Order languages so the busiest come first: minutes in the last 30 days,
// then lifetime minutes, then the user's own order. Used by the plot tabs and
// the log sheet's language chips.
import { localDateStr } from './date.js'

export function languagesByActivity(languages, entries, now = new Date(), windowDays = 30) {
  const since = new Date(now)
  since.setDate(since.getDate() - (windowDays - 1))
  const sinceStr = localDateStr(since)
  const recent = new Map()
  const lifetime = new Map()
  for (const e of entries) {
    const m = (Number(e.hours) || 0) * 60 + (Number(e.minutes) || 0)
    lifetime.set(e.languageId, (lifetime.get(e.languageId) || 0) + m)
    if (e.date >= sinceStr) recent.set(e.languageId, (recent.get(e.languageId) || 0) + m)
  }
  return languages
    .map((lang, i) => ({ lang, i }))
    .sort((a, b) =>
      (recent.get(b.lang.id) || 0) - (recent.get(a.lang.id) || 0) ||
      (lifetime.get(b.lang.id) || 0) - (lifetime.get(a.lang.id) || 0) ||
      a.i - b.i)
    .map(({ lang }) => lang)
}
