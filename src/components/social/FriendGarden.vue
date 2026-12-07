<template>
  <!-- Renders nothing until the garden loads, and nothing at all if it can't
       (friend_garden migration not applied, or the friend has no languages),
       so the profile underneath never shows a broken box. -->
  <div v-if="garden && languages.length">
    <div class="relative border border-ink overflow-hidden bg-[#dceef7]">
      <PlotView
        :scene="scene"
        :aria-label="current ? `${current.name} garden plot, ${stageName}` : 'Garden plot'"
      />

      <div v-if="current" class="plot-hud absolute top-2 left-2 max-w-[calc(100%-1rem)] flex items-center gap-2 px-2 py-1">
        <span class="w-2.5 h-2.5 shrink-0" :style="{ backgroundColor: current.color }" aria-hidden="true"></span>
        <span class="font-display font-extrabold text-[14px] leading-5 truncate" style="unicode-bidi: plaintext">{{ current.name }}</span>
        <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-gold-soft shrink-0">{{ stageName }}</span>
      </div>

      <p
        v-if="wateredLine"
        class="plot-hud absolute bottom-2 left-2 max-w-[calc(100%-1rem)] px-2 py-1 text-[12px] leading-4 truncate"
      >
        {{ wateredLine }}
      </p>
    </div>

    <div
      v-if="languages.length > 1"
      class="flex gap-1.5 overflow-x-auto fg-noscroll mt-2"
      role="tablist"
      aria-label="Their language plots"
    >
      <button
        v-for="(lang, i) in languages"
        :key="lang.id"
        role="tab"
        :aria-selected="i === index"
        @click="index = i"
        class="shrink-0 inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
        :class="i === index ? 'text-white' : 'border-line bg-paper text-ink hover:border-stone-400'"
        :style="i === index ? { backgroundColor: lang.color, borderColor: lang.color, unicodeBidi: 'plaintext' } : { unicodeBidi: 'plaintext' }"
      >
        <span v-if="i !== index" class="w-1.5 h-1.5" :style="{ backgroundColor: lang.color }" aria-hidden="true"></span>
        {{ lang.name }}
      </button>
    </div>
  </div>
</template>

<script setup>
// A friend's garden, read-only: their pixel plots exactly as they decorated
// them, one language at a time. Data comes from the friend_garden RPC (one
// call per open) as precomputed hour stats, because the client never sees a
// friend's raw entries. No editor, seeds, download or swipe; just a look.
import { ref, computed, watch, inject } from 'vue'
import PlotView from '../garden/PlotView.vue'
import { buildPlotScene } from '../../lib/plotScene.js'
import { finishedCountFromCodes } from '../../lib/bookStats.js'

const props = defineProps({
  friendId: { type: String, required: true },
  // Their streak, so night plots get fireflies the same way theirs do.
  streak: { type: Number, default: 0 },
})

const social = inject('social')

const garden = ref(null)
const index = ref(0)
let token = 0

watch(() => props.friendId, async (id) => {
  const mine = ++token
  garden.value = null
  index.value = 0
  const g = await social.fetchFriendGarden(id)
  if (mine === token) garden.value = g
}, { immediate: true })

// Ordered by the RPC: most recently tended first.
const languages = computed(() => garden.value?.languages || [])
const current = computed(() => languages.value[index.value] || null)

// Their finished books per language → the same reading stack they see.
const booksFinished = computed(() =>
  finishedCountFromCodes(garden.value?.booksFinished || [], languages.value)
)

const scene = computed(() => buildPlotScene({
  language: current.value,
  items: garden.value?.items || [],
  stats: current.value?.stats || null,
  now: new Date(),
  streak: props.streak,
  booksFinished: current.value ? booksFinished.value[current.value.id] || 0 : 0,
}))

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
const stageName = computed(() => cap(scene.value.meta?.stage || ''))

const wateredLine = computed(() => {
  const d = scene.value.meta?.daysSinceWatered
  if (d == null) return 'Not yet watered'
  if (d === 0) return 'Watered today'
  if (d === 1) return 'Watered yesterday'
  return `Watered ${d}d ago`
})
</script>

<style scoped>
.fg-noscroll {
  scrollbar-width: none;
}
.fg-noscroll::-webkit-scrollbar {
  display: none;
}
/* Same game HUD plate as PlotCarousel, so a friend's plot reads like yours. */
.plot-hud {
  background: rgba(17, 36, 26, 0.78);
  color: #f7f8f1;
  clip-path: polygon(2px 0, calc(100% - 2px) 0, 100% 2px, 100% calc(100% - 2px),
    calc(100% - 2px) 100%, 2px 100%, 0 calc(100% - 2px), 0 2px);
}
</style>
