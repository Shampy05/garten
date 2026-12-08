<template>
  <div class="animate-grow-in">
    <!-- The plot is the hero: edge to edge on phones, with its name, stage and
         growth drawn on it as small game HUD plates. Swipe to change language. -->
    <div
      class="relative -mx-4 sm:mx-0 sm:border sm:border-ink overflow-hidden bg-[#dceef7]"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <PlotView
        ref="plotView"
        :scene="scene"
        :water-nonce="stampNonce"
        :aria-label="current ? `${nameFor(current)} garden plot, ${stageLabel}.${growthLine ? ` ${growthLine}.` : ''}${visitorsLabel}` : 'Empty garden plot'"
      />

      <!-- Name plate -->
      <div v-if="current" class="plot-hud absolute top-2 left-2 max-w-[calc(100%-7rem)] flex items-center gap-2 px-2 py-1">
        <span class="w-2.5 h-2.5 shrink-0" :style="{ backgroundColor: current.color }" aria-hidden="true"></span>
        <h2 class="font-display font-extrabold text-[15px] leading-5 truncate" style="unicode-bidi: plaintext">{{ nameFor(current) }}</h2>
        <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-gold-soft shrink-0">{{ stageName }}</span>
      </div>
      <p v-else class="plot-hud absolute top-2 left-2 right-2 px-2 py-1 text-sm">Add a language to plant your first plot.</p>

      <!-- Top-right: the sky is empty there, so the secondary controls live
           here and the ground row stays clear for the plant and book stack. -->
      <div class="absolute top-2 right-2 flex gap-1.5">
        <button @click="downloadPortrait" class="plot-hud plot-hud-btn w-8 h-8" title="Download plot portrait" aria-label="Download plot portrait">
          <Download :size="15" />
        </button>
        <button
          @click="$emit('collapse')"
          class="plot-hud plot-hud-btn w-8 h-8"
          title="Hide garden"
          aria-label="Hide garden"
        >
          <ChevronUp :size="16" />
        </button>
      </div>

      <!-- Growth line: re-presses when a session waters this plot. Shows one
           fact (hours to the next stage, else when it was last watered); the
           full line is in the title. -->
      <p
        v-if="current && growthLine"
        :key="stampNonce"
        class="plot-hud absolute bottom-2 left-2 max-w-[calc(100%-10rem)] px-2 py-1 text-[12px] leading-4 truncate tabular-nums"
        :class="{ 'animate-stamp': stampNonce > 0 }"
        :title="growthLine"
      >
        {{ growthShort }}
      </p>

      <div class="absolute bottom-2 right-2 flex gap-1.5">
        <button
          v-if="current"
          @click="$emit('arrange', current.id)"
          class="plot-hud plot-hud-btn h-8 px-2.5 gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em]"
        >
          <Paintbrush :size="13" />
          Customise
          <span v-if="seeds != null && trayCount" class="font-mono text-[11px] leading-4 px-1 bg-gold-soft text-ink tabular-nums" :aria-label="`${trayCount} in tray`">{{ trayCount }}</span>
        </button>
      </div>
    </div>

    <!-- Language tabs under the plot; the open one filled in its colour -->
    <div
      v-if="languages.length > 1"
      class="flex gap-1.5 overflow-x-auto pp-noscroll -mx-4 px-4 sm:mx-0 sm:px-0 mt-2.5"
      role="tablist"
      aria-label="Language plots"
    >
      <button
        v-for="(lang, i) in languages"
        :key="lang.id"
        role="tab"
        :aria-selected="i === index"
        @click="select(i)"
        class="shrink-0 inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
        :class="i === index ? 'text-white' : 'border-line bg-paper text-ink hover:border-stone-400'"
        :style="i === index ? { backgroundColor: lang.color, borderColor: lang.color, unicodeBidi: 'plaintext' } : { unicodeBidi: 'plaintext' }"
      >
        <span v-if="i !== index" class="w-1.5 h-1.5" :style="{ backgroundColor: lang.color }" aria-hidden="true"></span>
        {{ nameFor(lang) }}
      </button>
    </div>
  </div>
</template>

<script setup>
// The My Garden hero: one language's pixel plot at a time, swipe or tap a
// language tab to move between languages. The selected language persists
// under `garten:plotLanguage`. The parent can jump to a plot (e.g. the
// language just logged) via the exposed selectById().
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { Download, ChevronUp, Paintbrush } from 'lucide-vue-next'
import PlotView from './PlotView.vue'
import { buildPlotScene } from '../../lib/plotScene.js'
import { downloadPlotPortrait } from '../../lib/portrait.js'
import { useToast } from '../../composables/useToast.js'

const props = defineProps({
  languages: { type: Array, default: () => [] },
  entries: { type: Array, default: () => [] },
  items: { type: Array, default: () => [] },
  streak: { type: Number, default: 0 },
  // Seed balance; null hides the seeds pill and tray count (plots migration
  // absent). Customise stays available: flower and ground don't need seeds.
  seeds: { type: Number, default: null },
  // languageId → words reviewed today. Brings a bee to that plot.
  wordsReviewedToday: { type: Object, default: () => ({}) },
  // languageId → books finished in it. Grows a reading stack on that plot.
  booksFinished: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['collapse', 'select', 'arrange'])

const trayCount = computed(() => props.items.filter((i) => !i.languageId).length)

const STORAGE_KEY = 'garten:plotLanguage'

const index = ref(0)
const current = computed(() => props.languages[index.value] || null)

function nameFor(lang) {
  const alias = typeof lang?.nickname === 'string' ? lang.nickname.trim() : ''
  return alias || lang?.name || ''
}

function select(i) {
  const n = props.languages.length
  if (!n) return
  index.value = ((i % n) + n) % n
  try { localStorage.setItem(STORAGE_KEY, props.languages[index.value].id) } catch { /* private mode */ }
}
function step(d) { select(index.value + d) }

function selectById(id) {
  const i = props.languages.findIndex((l) => l.id === id)
  if (i >= 0) select(i)
}

// Restore the remembered plot, and keep the index valid as languages change.
watch(() => props.languages.map((l) => l.id).join('|'), () => {
  let saved = null
  try { saved = localStorage.getItem(STORAGE_KEY) } catch { /* ignore */ }
  const i = props.languages.findIndex((l) => l.id === (current.value?.id ?? saved))
  index.value = i >= 0 ? i : 0
}, { immediate: true })

watch(current, (lang) => emit('select', lang?.id ?? null), { immediate: true })

// Hour-granular sky: a 10-minute clock tick is plenty (same as GardenScene).
const now = ref(new Date())
let clock = null
onMounted(() => { clock = setInterval(() => { now.value = new Date() }, 10 * 60 * 1000) })
onBeforeUnmount(() => { if (clock) clearInterval(clock) })

const scene = computed(() => buildPlotScene({
  language: current.value,
  entries: props.entries,
  items: props.items,
  now: now.value,
  streak: props.streak,
  wordsReviewedToday: current.value ? props.wordsReviewedToday[current.value.id] || 0 : 0,
  booksFinished: current.value ? props.booksFinished[current.value.id] || 0 : 0,
}))

// "A bee and a ladybird are visiting." for screen readers; the critters are
// otherwise only drawn on the canvas.
const VISITOR_NAMES = { bee: 'a bee', ladybird: 'a ladybird', butterfly: 'a butterfly', snail: 'a snail' }
const visitorsLabel = computed(() => {
  const names = (scene.value.visitors || []).map((v) => VISITOR_NAMES[v]).filter(Boolean)
  if (!names.length) return ''
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return ` ${list[0].toUpperCase()}${list.slice(1)} ${names.length === 1 ? 'is' : 'are'} visiting.`
})

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
const stageLabel = computed(() => {
  const m = scene.value.meta
  if (!m) return ''
  if (!m.next) return cap(m.stage)
  const h = m.hoursToNext
  const left = h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : `${Math.ceil(h)}h`
  return `${cap(m.stage)} · ${left} to ${m.next}`
})

const stageName = computed(() => cap(scene.value.meta?.stage || ''))

// "12h to flourish · watered today"
const growthLine = computed(() => {
  const m = scene.value.meta
  if (!m) return ''
  const parts = []
  if (m.next) {
    const h = m.hoursToNext
    parts.push(`${h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : `${Math.ceil(h)}h`} to ${m.next}`)
  }
  const d = m.daysSinceWatered
  parts.push(d == null ? 'not yet watered'
    : d === 0 ? 'watered today'
    : d === 1 ? 'watered yesterday'
    : `watered ${d}d ago`)
  return parts.join(' · ')
})
// The plate on the plot: the first part only. The plant's look (thirsty,
// the snail) already says how long it has rested.
const growthShort = computed(() => growthLine.value.split(' · ')[0])

// Water the plot (watering-can animation + the growth plate re-presses).
// App calls water(languageId) right after a session is logged; it jumps to
// that language's plot first.
const stampNonce = ref(0)
function water(id) {
  if (id) selectById(id)
  stampNonce.value++
}

// Horizontal swipe between plots; ignore mostly-vertical gestures (scrolling).
let touch = null
function onTouchStart(e) {
  const t = e.changedTouches[0]
  touch = { x: t.clientX, y: t.clientY }
}
function onTouchEnd(e) {
  if (!touch) return
  const t = e.changedTouches[0]
  const dx = t.clientX - touch.x
  const dy = t.clientY - touch.y
  touch = null
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1)
}

const plotView = ref(null)
const toast = useToast()
async function downloadPortrait() {
  try {
    await downloadPlotPortrait(plotView.value?.canvasEl, { name: current.value ? nameFor(current.value) : '' })
  } catch {
    toast.error('Portrait failed to grow — try again.')
  }
}

defineExpose({ selectById, water })
</script>

<style scoped>
.pp-noscroll {
  scrollbar-width: none;
}
.pp-noscroll::-webkit-scrollbar {
  display: none;
}
/* Game HUD plate: dark glass with stepped pixel corners, so labels sit on
   any sky (dawn, day, night) and read as part of the game. */
.plot-hud {
  background: rgba(17, 36, 26, 0.78);
  color: #f7f8f1;
  clip-path: polygon(2px 0, calc(100% - 2px) 0, 100% 2px, 100% calc(100% - 2px),
    calc(100% - 2px) 100%, 2px 100%, 0 calc(100% - 2px), 0 2px);
  --stamp-rot: 0deg;
}
.plot-hud-btn {
  @apply inline-flex items-center justify-center transition-colors;
}
.plot-hud-btn:focus-visible {
  outline: none;
  box-shadow: inset 0 0 0 2px #e9cf7d;
}
.plot-hud-btn:hover {
  background: rgba(17, 36, 26, 0.92);
  color: #e9cf7d;
}
</style>
