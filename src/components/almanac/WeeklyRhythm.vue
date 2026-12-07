<template>
  <div>
    <div class="flex items-baseline justify-between gap-2 mb-1 flex-wrap">
      <h3 class="gp-title text-lg">Weekly rhythm</h3>
      <span class="text-xs text-muted">average per weekday · {{ periodLabel }}</span>
    </div>

    <p v-if="!hasData" class="text-sm text-muted py-10 text-center">Log a few sessions and your week's rhythm appears here.</p>

    <template v-else>
      <!-- The headline: what the rhythm says, in words -->
      <p class="text-[15px] text-ink mb-4 leading-snug">
        <span class="font-display font-extrabold" style="font-stretch: 112%">{{ FULL[days[peak].label] }}</span>
        {{ peakLine }}
        <span v-if="quiet != null" class="text-muted"> {{ FULL_PLURAL[days[quiet].label] }} are quiet so far.</span>
      </p>

      <div ref="wrap" class="relative max-w-[720px]">
        <svg
          :viewBox="`0 0 ${W} ${H}`"
          :width="W"
          :height="H"
          class="block max-w-full overflow-visible"
          role="img"
          :aria-label="ariaSummary"
        >
          <defs>
            <clipPath v-for="(d, i) in days" :id="`rb-${uid}-${i}`" :key="i">
              <rect :x="cx(i) - barW / 2" :y="y(d.avg)" :width="barW" :height="Math.max(0, BASE - y(d.avg)) + 6" rx="6" />
            </clipPath>
          </defs>

          <!-- Recessive grid -->
          <g v-for="g in grid" :key="g">
            <line :x1="PAD_L" :x2="W" :y1="y(g)" :y2="y(g)" stroke="#c9cfbd" stroke-dasharray="2 4" />
            <text :x="PAD_L - 8" :y="y(g) + 3" text-anchor="end" class="axis-txt">{{ fmt(g) }}</text>
          </g>

          <g v-for="(d, i) in days" :key="d.label">
            <!-- Today's column gets a soft wash -->
            <rect
              v-if="i === todayIdx"
              :x="cx(i) - colW / 2 + 2"
              :y="TOP - 8"
              :width="colW - 4"
              :height="BASE - TOP + 30"
              rx="10"
              fill="#1f3d2b"
              opacity="0.05"
            />
            <!-- Stacked by language, busiest language at the soil -->
            <g v-if="d.avg > 0" :clip-path="`url(#rb-${uid}-${i})`" class="bar" :style="{ animationDelay: `${i * 55}ms` }">
              <rect
                v-for="seg in stack(d)"
                :key="seg.languageId"
                :x="cx(i) - barW / 2"
                :y="seg.y"
                :width="barW"
                :height="seg.h"
                :fill="colorFor(seg.languageId)"
                :opacity="hover != null && hover !== i ? 0.45 : 1"
              />
            </g>
            <circle v-else :cx="cx(i)" :cy="BASE - 3" r="2.5" fill="#a39a8a" />

            <!-- Selective value labels: the peak, and whatever you hover -->
            <text
              v-if="d.avg > 0 && (i === peak || i === hover)"
              :x="cx(i)"
              :y="y(d.avg) - 7"
              text-anchor="middle"
              class="val-txt"
            >{{ fmt(d.avg) }}</text>

            <text :x="cx(i)" :y="H - 8" text-anchor="middle" class="day-txt" :class="{ 'day-txt--today': i === todayIdx }">{{ d.label }}</text>

            <rect
              :x="cx(i) - colW / 2"
              y="0"
              :width="colW"
              :height="H"
              fill="transparent"
              tabindex="0"
              class="outline-none"
              :aria-label="ariaDay(d)"
              @mouseenter="hover = i"
              @mouseleave="hover = null"
              @focus="hover = i"
              @blur="hover = null"
            />
          </g>

          <line :x1="PAD_L" :x2="W" :y1="BASE + 1" :y2="BASE + 1" stroke="#8a6446" stroke-width="3" stroke-linecap="round" />
        </svg>

        <!-- Hover breakdown -->
        <div v-if="hover != null && days[hover].avg > 0" class="chart-tip" :style="tipStyle">
          <div class="font-semibold mb-1">{{ FULL_PLURAL[days[hover].label] }} · avg {{ fmt(days[hover].avg) }}</div>
          <div v-for="seg in [...days[hover].byLang].reverse()" :key="seg.languageId" class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full shrink-0" :style="{ backgroundColor: colorFor(seg.languageId) }"></span>
            <span class="flex-1" style="unicode-bidi: plaintext">{{ nameFor(seg.languageId) }}</span>
            <span class="tabular-nums">{{ fmt(seg.avg) }}</span>
          </div>
          <div class="mt-1 opacity-70">practised {{ days[hover].activeDays }} of {{ days[hover].occurrences }}</div>
        </div>
      </div>

      <!-- Legend (2+ languages), busiest first -->
      <div v-if="legend.length > 1" class="flex flex-wrap gap-x-4 gap-y-1 mt-3">
        <span v-for="id in legend" :key="id" class="inline-flex items-center gap-1.5 text-xs text-ink">
          <span class="w-2.5 h-2.5 rounded-[3px]" :style="{ backgroundColor: colorFor(id) }"></span>
          <span style="unicode-bidi: plaintext">{{ nameFor(id) }}</span>
        </span>
      </div>
    </template>
  </div>
</template>

<script setup>
// Average minutes per weekday for the selected period, each day a bar stacked
// by language (busiest language at the bottom, in a fixed order across days),
// with a one-line read of your strongest and quietest days above it. The SVG
// is laid out at the container's real width so text never scales.
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { weekdayRhythm, niceMax } from '../../lib/almanac.js'
import { useLanguageLookup } from '../../composables/useLanguageLookup.js'
import { localDateStr } from '../../lib/date.js'

const props = defineProps({
  entries: { type: Array, default: () => [] },
  languages: { type: Array, default: () => [] },
  // Language ids busiest-first, so stacks and legend share one order.
  order: { type: Array, default: () => [] },
  start: { type: String, required: true },
  end: { type: String, required: true },
  periodLabel: { type: String, default: '' },
})

const { nameFor, colorFor } = useLanguageLookup(() => props.languages)
const uid = Math.random().toString(36).slice(2, 8)

// -- layout -----------------------------------------------------------------
const wrap = ref(null)
const W = ref(320)
const H = 190
const PAD_L = 34
const TOP = 26
const BASE = H - 30
let ro = null
// The wrapper only exists once there's data, so measure when it appears.
watch(wrap, (el) => {
  ro?.disconnect()
  if (!el) return
  const measure = () => { W.value = Math.max(260, Math.round(el.clientWidth)) }
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(measure)
    ro.observe(el)
  }
}, { flush: 'post' })
onBeforeUnmount(() => ro?.disconnect())

const colW = computed(() => (W.value - PAD_L) / 7)
const barW = computed(() => Math.min(40, Math.max(14, colW.value * 0.5)))
const cx = (i) => PAD_L + colW.value * (i + 0.5)

// -- data -------------------------------------------------------------------
const effectiveEnd = computed(() => {
  const today = localDateStr(new Date())
  return props.end > today ? today : props.end
})
const days = computed(() => weekdayRhythm(props.entries, props.start, effectiveEnd.value, props.order))
const hasData = computed(() => days.value.some((d) => d.avg > 0))

const STEPS = [30, 60, 120, 180, 240, 360, 480, 720]
const max = computed(() => {
  const top = Math.max(15, ...days.value.map((d) => d.avg))
  return STEPS.find((s) => s >= top) || niceMax(top)
})
const grid = computed(() => [max.value / 2, max.value])
const y = (v) => BASE - (v / max.value) * (BASE - TOP)

// Segments bottom-up with a 2px paper gap between languages.
function stack(d) {
  const out = []
  let acc = 0
  d.byLang.forEach((seg, k) => {
    const y0 = y(acc)
    acc += seg.avg
    const y1 = y(acc)
    const gap = k > 0 ? 2 : 0
    out.push({ languageId: seg.languageId, y: y1, h: Math.max(0, y0 - y1 - gap) })
  })
  return out
}

const peak = computed(() => {
  let best = 0
  days.value.forEach((d, i) => { if (d.avg > days.value[best].avg) best = i })
  return best
})
// A weekday that has come round at least twice with no practice at all.
const quiet = computed(() => {
  const idx = days.value.findIndex((d) => d.occurrences >= 2 && d.activeDays === 0)
  return idx >= 0 ? idx : null
})
const todayIdx = computed(() => (new Date().getDay() + 6) % 7)

const legend = computed(() => {
  const seen = new Set()
  for (const d of days.value) for (const s of d.byLang) seen.add(s.languageId)
  const ordered = props.order.filter((id) => seen.has(id))
  for (const id of seen) if (!ordered.includes(id)) ordered.push(id)
  return ordered
})

// -- words --------------------------------------------------------------------
const FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }
const FULL_PLURAL = { Mon: 'Mondays', Tue: 'Tuesdays', Wed: 'Wednesdays', Thu: 'Thursdays', Fri: 'Fridays', Sat: 'Saturdays', Sun: 'Sundays' }

function fmt(m) {
  m = Math.round(m)
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const r = m % 60
    return r ? `${h}h ${r}m` : `${h}h`
  }
  return `${m}m`
}

const peakLine = computed(() => {
  const d = days.value[peak.value]
  return `is your garden day: ${fmt(d.avg)} on average, practised ${d.activeDays} of ${d.occurrences}.`
})

const ariaDay = (d) => `${FULL_PLURAL[d.label]}: average ${fmt(d.avg)}, practised ${d.activeDays} of ${d.occurrences}`
const ariaSummary = computed(() => 'Average time per weekday: ' + days.value.map((d) => `${d.label} ${fmt(d.avg)}`).join(', '))

// -- hover --------------------------------------------------------------------
const hover = ref(null)
const tipStyle = computed(() => {
  if (hover.value == null) return {}
  const x = cx(hover.value)
  const left = Math.min(W.value - 90, Math.max(90, x))
  return { left: `${left}px`, top: `${Math.max(0, y(days.value[hover.value].avg) - 12)}px` }
})
</script>

<style scoped>
.axis-txt {
  font-size: 10px;
  fill: #56645a;
}
.val-txt {
  font-family: Archivo, sans-serif;
  font-weight: 800;
  font-size: 12px;
  fill: #1b211d;
}
.day-txt {
  font-size: 12px;
  fill: #56645a;
}
.day-txt--today {
  fill: #1b211d;
  font-weight: 700;
}
.bar {
  transform-box: fill-box;
  transform-origin: bottom;
  animation: grow 650ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
@keyframes grow {
  from { transform: scaleY(0); }
  to { transform: none; }
}
.chart-tip {
  @apply absolute -translate-x-1/2 -translate-y-full pointer-events-none rounded-lg bg-ink text-paper text-xs px-2.5 py-2 min-w-[10rem] z-10;
}
</style>
