<template>
  <div>
    <div class="flex items-baseline justify-between gap-2 mb-3">
      <h3 class="gp-title text-lg">Top languages</h3>
      <span class="text-xs text-muted">{{ periodLabel }}</span>
    </div>

    <p v-if="!shares.length" class="text-sm text-muted py-10 text-center">Nothing planted in this period yet.</p>

    <div v-else class="flex items-center gap-x-5 gap-y-2 flex-wrap">
      <!-- PROTOTYPE (`?jar`): the sand jar in place of the flower. -->
      <SandJar
        v-if="jar"
        :entries="entries"
        :languages="languages"
        :range="range"
        :weekly-goal="weeklyGoal"
        :active="active"
        :name-for="nameFor"
      />
      <!-- The flower: one petal per language, length by hours (area-true sqrt). -->
      <svg
        v-else
        viewBox="-110 -110 220 220"
        class="w-44 h-44 shrink-0 mx-auto overflow-visible"
        role="img"
        :aria-label="ariaSummary"
      >
        <g v-for="(p, i) in petals" :key="p.languageId" :transform="`rotate(${p.angle})`">
          <path
            :d="p.d"
            :fill="p.color"
            stroke="#f7f8f1"
            stroke-width="2"
            stroke-linejoin="round"
            class="bloom-petal"
            :class="{ 'bloom-petal--dim': active && active !== p.languageId }"
            :style="{ animationDelay: `${i * 70}ms` }"
            @mouseenter="active = p.languageId"
            @mouseleave="active = null"
          />
        </g>
        <circle r="30" fill="#f7f8f1" stroke="#c9cfbd" stroke-width="1" />
        <circle r="24" fill="#f2c94c" opacity="0.18" />
        <text y="2" text-anchor="middle" class="bloom-num">{{ centre.value }}</text>
        <text y="17" text-anchor="middle" class="bloom-cap">{{ centre.caption }}</text>
      </svg>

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
// "Top languages": a flower whose petals are your languages for the selected period: petal
// length ∝ √hours (so petal area tracks time), coloured in each language's
// own colour. Petals unfurl on mount; hover/focus a petal or legend row to
// read it in the centre.
import { ref, computed } from 'vue'
import { languageShares } from '../../lib/almanac.js'
import { currentStreak } from '../../lib/date.js'
import { useLanguageLookup } from '../../composables/useLanguageLookup.js'
import SandJar from './SandJar.vue' // PROTOTYPE (`?jar`)

const props = defineProps({
  entries: { type: Array, default: () => [] },
  languages: { type: Array, default: () => [] },
  periodLabel: { type: String, default: '' },
  // PROTOTYPE (`?jar`): show the sand jar instead of the flower.
  jar: { type: Boolean, default: false },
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

const totalMins = computed(() => shares.value.reduce((a, s) => a + s.minutes, 0))

const hrs = (m) => (m >= 60 ? `${(m / 60).toFixed(1)}h` : `${Math.round(m)}m`)

const petals = computed(() => {
  const list = shares.value
  if (!list.length) return []
  // One language owns the whole flower: show it as a full bloom.
  const slots = list.length === 1 ? Array.from({ length: 6 }, () => list[0]) : list
  const n = slots.length
  const max = Math.max(...list.map((s) => s.minutes))
  const R_MIN = 44
  const R_MAX = 104
  const w = Math.max(12, Math.min(30, 190 / n))
  return slots.map((s, i) => {
    const L = R_MIN + (R_MAX - R_MIN) * Math.sqrt(s.minutes / max)
    return {
      languageId: list.length === 1 ? `${s.languageId}-${i}` : s.languageId,
      color: colorFor(s.languageId),
      angle: (360 / n) * i,
      d: `M0,-22 C${w},-${(L * 0.4).toFixed(1)} ${w * 0.85},-${(L * 0.85).toFixed(1)} 0,-${L.toFixed(1)} C-${w * 0.85},-${(L * 0.85).toFixed(1)} -${w},-${(L * 0.4).toFixed(1)} 0,-22 Z`,
    }
  })
})

const centre = computed(() => {
  const s = active.value && shares.value.find((x) => x.languageId === active.value)
  if (s) return { value: hrs(s.minutes), caption: nameFor(s.languageId) }
  return { value: hrs(totalMins.value), caption: 'in total' }
})

const ariaSummary = computed(() =>
  'Time per language: ' + shares.value.map((s) => `${nameFor(s.languageId)} ${hrs(s.minutes)}`).join(', ')
)
</script>

<style scoped>
.bloom-petal {
  transform-origin: 0 0;
  transform-box: view-box;
  animation: unfurl 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: opacity 150ms;
}
.bloom-petal--dim {
  opacity: 0.3;
}
@keyframes unfurl {
  from { transform: scale(0.15) rotate(-24deg); opacity: 0; }
  to { transform: none; opacity: 1; }
}
.bloom-num {
  font-family: Archivo, sans-serif;
  font-weight: 800;
  font-stretch: 112%;
  font-size: 17px;
  fill: #1b211d;
}
.bloom-cap {
  font-size: 9px;
  fill: #56645a;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
}
</style>
