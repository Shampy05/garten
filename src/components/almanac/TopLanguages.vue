<template>
  <div>
    <div class="flex items-baseline justify-between gap-2 mb-3">
      <h3 class="gp-title text-lg">Top languages</h3>
      <span class="text-xs text-muted">{{ periodLabel }}</span>
    </div>

    <p v-if="!shares.length" class="text-sm text-muted py-10 text-center">Nothing planted in this period yet.</p>

    <div v-else class="flex items-center gap-x-5 gap-y-2 flex-wrap">
      <!-- The period as a jar of sand, one layer per session. -->
      <SandJar
        :entries="entries"
        :languages="languages"
        :range="range"
        :weekly-goal="weeklyGoal"
        :active="active"
        :name-for="nameFor"
      />

      <!-- Legend doubles as the value table. -->
      <ul class="flex-1 min-w-[13rem] space-y-1">
        <li v-for="s in shares" :key="s.languageId">
          <button
            class="w-full flex items-center gap-2 py-1 text-left rounded-md transition-opacity"
            :class="active && active !== s.languageId ? 'opacity-40' : ''"
            @mouseenter="active = s.languageId"
            @mouseleave="active = null"
            @focus="active = s.languageId"
            @blur="active = null"
          >
            <span class="w-2.5 h-2.5 rounded-full shrink-0" :style="{ backgroundColor: colorFor(s.languageId) }"></span>
            <span class="text-sm font-semibold text-ink truncate flex-1" style="unicode-bidi: plaintext">{{ nameFor(s.languageId) }}</span>
            <span
              v-if="streaks[s.languageId] > 1"
              class="font-mono text-[11px] font-semibold text-official tabular-nums"
              :title="`${streaks[s.languageId]} day streak`"
            >{{ streaks[s.languageId] }}d</span>
            <span class="text-sm tabular-nums text-ink">{{ hrs(s.minutes) }}</span>
            <span class="text-xs tabular-nums text-muted w-9 text-right">{{ Math.round(s.share * 100) }}%</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
// "Top languages" for the selected period: the sand jar (SandJar.vue) beside
// a legend that doubles as the value table. Hover/focus a legend row to
// light that language's layers and read its time under the jar.
import { ref, computed } from 'vue'
import { languageShares } from '../../lib/almanac.js'
import { currentStreak } from '../../lib/date.js'
import { useLanguageLookup } from '../../composables/useLanguageLookup.js'
import SandJar from './SandJar.vue'

const props = defineProps({
  entries: { type: Array, default: () => [] },
  languages: { type: Array, default: () => [] },
  periodLabel: { type: String, default: '' },
  weeklyGoal: { type: [Number, String], default: null },
  range: { type: Object, default: null },
})

const { nameFor, colorFor } = useLanguageLookup(() => props.languages)
const active = ref(null)

const shares = computed(() => languageShares(props.entries))
// Current run of consecutive days per language (shown as "3d").
const streaks = computed(() => {
  const dates = new Map()
  for (const e of props.entries) {
    if (!dates.has(e.languageId)) dates.set(e.languageId, new Set())
    dates.get(e.languageId).add(e.date)
  }
  const out = {}
  for (const [id, set] of dates) out[id] = currentStreak(set)
  return out
})

const hrs = (m) => (m >= 60 ? `${(m / 60).toFixed(1)}h` : `${Math.round(m)}m`)
</script>
