<template>
  <div v-if="rows.length > 0" class="pt-1">
    <div class="flex items-baseline justify-between mb-5">
      <div class="flex items-center gap-1.5">
        <h3 class="gp-title text-lg">Fluency Horizon</h3>
        <button
          @click="showInfo = !showInfo"
          class="transition-colors"
          :class="showInfo ? 'text-garden-600' : 'text-stone-300 hover:text-garden-600'"
          title="How these targets are estimated"
          aria-label="How these targets are estimated"
        >
          <Info :size="14" />
        </button>
      </div>
      <button
        @click="$emit('manage')"
        class="text-xs text-stone-400 hover:text-garden-600 transition-colors"
        title="Set a starting level for each language"
      >
        Untracked hours
      </button>
    </div>

    <div class="space-y-5">
      <div v-for="row in visibleRows" :key="row.id">
        <div class="flex items-baseline gap-2 mb-2">
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" :style="{ backgroundColor: row.color }"></span>
          <span class="text-sm font-medium text-stone-700 truncate">{{ row.name }}</span>
          <span
            v-if="row.badge"
            class="text-[10px] font-semibold text-garden-700 bg-garden-50 ring-1 ring-garden-100 px-1.5 py-0.5 rounded-lg whitespace-nowrap"
          >
            {{ row.badge }}
          </span>
          <span class="text-sm font-semibold ml-auto whitespace-nowrap tabular-nums" :style="{ color: row.color }">
            {{ row.pctLabel }}
          </span>
        </div>

        <!-- Track with CEFR milestone ticks -->
        <div class="relative w-full bg-stone-100 h-2.5 overflow-hidden ring-1 ring-inset ring-black/5">
          <div class="absolute inset-0 flex">
            <div
              v-if="row.priorPct > 0"
              class="h-full transition-all duration-500"
              :style="{ width: row.priorPct + '%', backgroundColor: row.color, opacity: 0.4 }"
            ></div>
            <div
              v-if="row.loggedPct > 0"
              class="h-full transition-all duration-500"
              :style="{ width: row.loggedPct + '%', backgroundColor: row.color }"
            ></div>
          </div>
          <div
            v-for="tick in row.ticks"
            :key="tick.key"
            class="absolute top-0 h-full"
            :class="tick.prof ? 'w-0.5 bg-emerald-500' : 'w-px bg-white/70'"
            :style="{ left: tick.left + '%' }"
            :title="tick.label"
          ></div>
        </div>

        <div class="flex items-center justify-between mt-1.5 gap-2">
          <div class="flex items-baseline gap-2 min-w-0">
            <span class="text-xs whitespace-nowrap" :class="row.reached ? 'text-garden-600 font-medium' : 'text-stone-400'">
              {{ row.statusLabel }}
            </span>
            <span
              v-if="row.momentumLabel"
              class="text-[10px] font-medium whitespace-nowrap"
              :class="row.momentumDir === 'up' ? 'text-garden-600' : 'text-stone-400'"
              :title="`Pace ${row.momentumDir === 'up' ? 'up' : 'down'} vs the previous 4 weeks`"
            >
              {{ row.momentumLabel }} vs last month
            </span>
          </div>
          <button
            type="button"
            class="text-[10px] text-stone-400 whitespace-nowrap tabular-nums underline decoration-dotted decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink"
            :title="`Add hours of ${row.name} you didn't log here`"
            :aria-expanded="addingId === row.id"
            @click="toggleAdd(row)"
          >
            {{ row.totalHours }} / {{ row.goal }}h
          </button>
        </div>

        <!-- Catch up on time you didn't log: it joins this language's
             untracked hours (the pale part of the bar). -->
        <form
          v-if="addingId === row.id"
          class="flex items-center gap-2 mt-2 text-xs text-muted"
          @submit.prevent="saveHours(row)"
        >
          <label :for="`untracked-${row.id}`" class="whitespace-nowrap">Add untracked</label>
          <input
            :id="`untracked-${row.id}`"
            ref="hoursInput"
            v-model="hoursDraft"
            type="text"
            inputmode="decimal"
            enterkeyhint="done"
            autocomplete="off"
            placeholder="0"
            class="w-14 border-b border-ink bg-transparent text-ink text-right text-[16px] sm:text-xs leading-none px-0.5 focus:outline-none tabular-nums"
            @keydown.esc.prevent="addingId = null"
          />
          <span>h</span>
          <button type="submit" class="font-semibold text-garden-700 hover:text-ink">Add</button>
          <button type="button" class="hover:text-ink" @click="addingId = null">Cancel</button>
          <span class="ml-auto whitespace-nowrap tabular-nums text-stone-400">{{ fmtHours(row.priorHours) }}h untracked so far</span>
        </form>
      </div>
    </div>

    <button
      v-if="dormantRows.length > 0"
      @click="showAll = !showAll"
      class="mt-4 text-xs text-stone-400 hover:text-garden-600 transition-colors"
    >
      {{ showAll ? 'Hide untouched languages' : `Show ${dormantRows.length} more not yet started` }}
    </button>

    <p v-if="showInfo" class="text-[11px] text-stone-400 mt-4 leading-relaxed animate-fade-up">
      Targets estimate the hours to professional working proficiency (~CEFR B2/C1),
      based on FSI language-difficulty research<template v-if="nativeLanguage">, adjusted
      for how close {{ nativeLanguage }} is to each language</template>. Ticks mark the A2, B1
      and B2 milestones. Past proficiency the horizon extends to a mastery (~C2) target.
      Forecasts weight your recent sessions more heavily and only name a season (or a
      year, when it's far off). They step aside when the last four weeks have too little
      logged to go on. Time you didn't log here can be added as untracked hours: tap a
      language's hours.
    </p>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { Info } from 'lucide-vue-next'
import { localDateStr, daysBetween } from '../lib/date.js'
import {
  targetHours,
  masteryHours,
  forecastMonths,
  weightedWeeklyPace,
  paceMomentum,
  PACE_WINDOW_DAYS,
  LEVELS,
  forecastLabel,
  paceIsSteady,
  parseHoursInput,
} from '../lib/proficiency.js'

const props = defineProps({
  entries: { type: Array, required: true },
  languages: { type: Array, required: true },
  nativeLanguage: { type: String, default: null },
})

const emit = defineEmits(['manage', 'update-language'])

// Don't extrapolate a forecast from a trickle (absurdly far ETAs are cut off
// by forecastLabel).
const MIN_PACE_HOURS_PER_WEEK = 0.5

const showAll = ref(false)
const showInfo = ref(false)

const CEFR_TICKS = LEVELS.filter((l) => ['a2', 'b1', 'b2'].includes(l.key))

// All-time minutes per language, plus a per-day breakdown over the trailing
// pace window (indexed by days-ago) that feeds the recency-weighted forecast.
const stats = computed(() => {
  const todayStr = localDateStr(new Date())

  const total = {}
  const daily = {} // languageId -> array indexed by days-ago
  for (const e of props.entries) {
    const mins = e.hours * 60 + e.minutes
    total[e.languageId] = (total[e.languageId] || 0) + mins

    const age = daysBetween(e.date, todayStr)
    if (age >= 0 && age < PACE_WINDOW_DAYS) {
      if (!daily[e.languageId]) daily[e.languageId] = new Array(PACE_WINDOW_DAYS).fill(0)
      daily[e.languageId][age] += mins
    }
  }
  return { total, daily }
})

// Minutes logged in the last 28 days, from the per-day buckets.
function recentMinutes(minutesByAge) {
  let sum = 0
  for (let age = 0; age < 28; age++) sum += minutesByAge[age] || 0
  return sum
}

const fmtHours = (h) => (h > 0 && h < 100 ? (Math.round(h * 10) / 10) : Math.round(h))

// Inline "Add untracked" under a row. Adds to prior_hours (never below 0);
// the bar's pale segment grows, logged hours and the plots are untouched.
const addingId = ref(null)
const hoursDraft = ref('')
const hoursInput = ref(null)
const toggleAdd = async (row) => {
  if (addingId.value === row.id) { addingId.value = null; return }
  addingId.value = row.id
  hoursDraft.value = ''
  await nextTick()
  const el = Array.isArray(hoursInput.value) ? hoursInput.value[0] : hoursInput.value
  el?.focus()
}
const saveHours = (row) => {
  const h = parseHoursInput(hoursDraft.value)
  if (h == null) return
  addingId.value = null
  const next = Math.max(0, Math.round((row.priorHours + h) * 100) / 100)
  if (next !== row.priorHours) emit('update-language', { id: row.id, prior_hours: next })
}

const rows = computed(() => {
  return props.languages
    .map((lang) => {
      const base = targetHours(lang.name, props.nativeLanguage)
      const mastery = masteryHours(lang.name, props.nativeLanguage)
      const priorHours = Number(lang.prior_hours) || 0
      const loggedHours = (stats.value.total[lang.id] || 0) / 60
      const totalHours = priorHours + loggedHours

      // Three phases: working toward professional proficiency, then toward a
      // mastery (~C2) stretch target, then maintaining once that's reached.
      const reachedBase = totalHours >= base
      const reachedMastery = totalHours >= mastery
      const phase = reachedMastery ? 'maintaining' : reachedBase ? 'mastery' : 'learning'
      const goal = phase === 'learning' ? base : mastery

      const priorPct = Math.min((priorHours / goal) * 100, 100)
      const loggedPct = Math.min((loggedHours / goal) * 100, 100 - priorPct)
      const pct = Math.min((totalHours / goal) * 100, 100)

      // Milestone ticks, positioned against the active goal. Past proficiency a
      // green "proficiency reached" marker sits where the base target was.
      const scale = base / goal
      const ticks = CEFR_TICKS.map((l) => ({
        key: l.key,
        left: l.fraction * scale * 100,
        label: l.label,
        prof: false,
      }))
      if (phase !== 'learning') {
        ticks.push({ key: 'prof', left: scale * 100, label: 'Professional proficiency (~C1) reached', prof: true })
      }

      const minutesByAge = stats.value.daily[lang.id] || []
      const recentHours = recentMinutes(minutesByAge) / 60
      const weeklyPace = weightedWeeklyPace(minutesByAge)
      const remaining = Math.max(goal - totalHours, 0)

      // A date only when the recent pace is worth extrapolating; otherwise
      // the hours left, which a few unlogged sessions can't swing.
      const steady = paceIsSteady(minutesByAge)
      let statusLabel
      if (phase === 'maintaining') {
        statusLabel = 'Mastery reached — maintaining'
      } else {
        const when =
          steady && weeklyPace >= MIN_PACE_HOURS_PER_WEEK
            ? forecastLabel(forecastMonths(remaining, weeklyPace))
            : null
        statusLabel = when
          ? `${phase === 'mastery' ? 'Mastery' : 'Proficient'} ${when}`
          : `${Math.round(remaining)}h ${phase === 'mastery' ? 'to mastery' : 'to go'}`
      }

      // Badge acknowledging milestones already cleared.
      const badge = phase === 'maintaining' ? 'Mastery' : phase === 'mastery' ? 'Proficient' : null

      // Momentum vs the previous 4 weeks — only when it's a meaningful swing,
      // and not once a learner is just maintaining.
      let momentumLabel = null
      let momentumDir = null
      if (phase !== 'maintaining' && steady) {
        const m = paceMomentum(minutesByAge)
        if (m != null && Math.abs(m) >= 0.1) {
          const mPct = Math.round(m * 100)
          momentumDir = mPct > 0 ? 'up' : 'down'
          momentumLabel = `${mPct > 0 ? '+' : '−'}${Math.abs(mPct)}%`
        }
      }

      return {
        id: lang.id,
        // Display label honours the user's nickname; proficiency math above
        // still keys on the canonical name so a nickname change can never
        // move the target hour.
        name: (typeof lang.nickname === 'string' && lang.nickname.trim()) || lang.name,
        color: lang.color,
        goal,
        ticks,
        badge,
        phase,
        totalHours: totalHours.toFixed(totalHours > 0 && totalHours < 100 ? 1 : 0),
        priorHours,
        priorPct,
        loggedPct,
        reached: phase === 'maintaining',
        statusLabel,
        momentumLabel,
        momentumDir,
        pctLabel: pct === 0 ? '0%' : pct < 1 ? '<1%' : `${Math.round(pct)}%`,
        active: totalHours > 0 || recentHours > 0,
        sortKey: totalHours / base,
      }
    })
    .sort((a, b) => b.sortKey - a.sortKey)
})

// Languages with any progress lead; untouched ones collapse behind a toggle.
const activeRows = computed(() => rows.value.filter((r) => r.active))
const dormantRows = computed(() => rows.value.filter((r) => !r.active))
const visibleRows = computed(() => {
  if (activeRows.value.length === 0) return rows.value // fresh account: show targets
  return showAll.value ? rows.value : activeRows.value
})
</script>
