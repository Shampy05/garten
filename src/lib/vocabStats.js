// Pure view-model math for the Words tab's status line. Reads only fields
// useVocab already holds in memory (no new Supabase reads, no schema change).

import { localDateStr, daysBetween } from './date.js'

// Due forecast — how many words are due right now (today or earlier),
// tomorrow, and later this week (2–7 days out). A word overdue from a missed
// day still counts under "today", since it's due the moment the gardener
// opens the tab. Words further out than 7 days aren't bucketed — the
// forecast is meant to answer "what does the next week look like", not
// project the full ladder.
export function dueForecast(words = [], today = localDateStr(new Date())) {
  let dueToday = 0
  let dueTomorrow = 0
  let dueThisWeek = 0
  for (const w of words) {
    if (!w?.dueDate) continue
    const diff = daysBetween(today, w.dueDate)
    if (diff <= 0) dueToday += 1
    else if (diff === 1) dueTomorrow += 1
    else if (diff <= 7) dueThisWeek += 1
  }
  return { dueToday, dueTomorrow, dueThisWeek }
}
