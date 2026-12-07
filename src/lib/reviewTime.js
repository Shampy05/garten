// How much study time a Word Garden review round was worth, so reviewing can
// be logged as a `vocabulary` session (it waters the plot, keeps the streak and
// counts toward the weekly goal like any other study).
//
// Pure, so it's easy to test. The review modal records one event per grade
// ({ languageId, at } with `at` in ms) plus the moment the first card appeared.
// Each card is credited with the time since the previous event, capped at
// MAX_GAP_SECONDS so a phone left on the table doesn't log half an hour. That
// time goes to the language of the card that was just graded.

export const MAX_GAP_SECONDS = 60
// Used for the first card when the caller has no start time.
export const FIRST_CARD_SECONDS = 15

// Returns [{ languageId, minutes }], busiest language first. Minutes are
// rounded per language, and a language that rounds to 0 is dropped (a two-card
// round in 20 seconds isn't a session worth logging).
export function activeMinutesByLanguage(events = [], startedAt = null) {
  const sorted = events
    .filter((e) => e && e.languageId && Number.isFinite(e.at))
    .slice()
    .sort((a, b) => a.at - b.at)
  if (!sorted.length) return []

  const seconds = new Map()
  let prev = Number.isFinite(startedAt) && startedAt <= sorted[0].at ? startedAt : null
  for (const e of sorted) {
    const gap = prev === null ? FIRST_CARD_SECONDS : Math.min(MAX_GAP_SECONDS, (e.at - prev) / 1000)
    seconds.set(e.languageId, (seconds.get(e.languageId) || 0) + gap)
    prev = e.at
  }

  return [...seconds.entries()]
    .map(([languageId, secs]) => ({ languageId, minutes: Math.round(secs / 60) }))
    .filter((r) => r.minutes >= 1)
    .sort((a, b) => b.minutes - a.minutes || a.languageId.localeCompare(b.languageId))
}

// Cards per review round. A short round is easy to start, and "Keep going"
// chains the next one when there's more to do.
export const ROUND_SIZE = 10

// Rough length of a round, for the "about N min" hint before starting one.
export const SECONDS_PER_CARD = 12
export function estimateMinutes(cardCount) {
  if (!cardCount) return 0
  return Math.max(1, Math.round((cardCount * SECONDS_PER_CARD) / 60))
}
