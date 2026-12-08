<template>
  <!-- PROTOTYPE (sand jar, `?jar`): stands in for the bloom's flower. -->
  <figure class="sand-jar shrink-0 mx-auto">
    <canvas
      ref="canvas"
      :width="model.geometry.width"
      :height="model.geometry.height"
      class="sand-jar__canvas"
      role="img"
      :aria-label="ariaLabel"
    ></canvas>
    <figcaption class="text-center leading-tight mt-1" aria-hidden="true">
      <template v-if="activeShare">
        <span class="jar-num">{{ hrs(activeShare.minutes) }}</span>
        <span class="jar-cap"> · {{ nameFor(activeShare.languageId) }}</span>
      </template>
      <template v-else>
        <span class="jar-num">{{ hrs(model.totalMinutes) }}</span>
        <span v-if="model.pct != null" class="jar-cap"> · {{ Math.round(model.pct * 100) }}% of goal</span>
      </template>
    </figcaption>
  </figure>
</template>

<script setup>
// PROTOTYPE: a pixel-art jar of sand for the period. Layout and pixels are
// pure (src/lib/sandJar.js); this paints them onto a tiny canvas scaled up
// with `image-rendering: pixelated`, pours the sand in once on mount (~1s,
// skipped under reduced motion) and fades other languages while one is
// active in the legend.
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { buildSandJar, jarPixels } from '../../lib/sandJar.js'
import { localDateStr } from '../../lib/date.js'

const props = defineProps({
  entries: { type: Array, default: () => [] },
  languages: { type: Array, default: () => [] },
  range: { type: Object, default: null },
  weeklyGoal: { type: [Number, String], default: null },
  active: { type: String, default: null },
  nameFor: { type: Function, default: (id) => id },
  today: { type: String, default: null }, // 'YYYY-MM-DD'; defaults to now
})

const canvas = ref(null)
const model = computed(() =>
  buildSandJar({
    entries: props.entries,
    languages: props.languages,
    range: props.range,
    weeklyGoalHours: props.weeklyGoal,
    today: props.today || localDateStr(new Date()),
  })
)

const hrs = (m) => (m >= 60 ? `${(m / 60).toFixed(1)}h` : `${Math.round(m)}m`)

const activeShare = computed(() => {
  if (!props.active) return null
  const minutes = model.value.layers.filter((l) => l.languageId === props.active).reduce((s, l) => s + l.minutes, 0)
  return minutes ? { languageId: props.active, minutes } : null
})

const ariaLabel = computed(() => {
  const m = model.value
  const parts = [`Sand jar: ${hrs(m.totalMinutes)} this period`]
  if (m.pct != null) parts.push(`${Math.round(m.pct * 100)}% of the ${Math.round(m.goalHours * 10) / 10} hour goal`)
  if (m.topLanguageId) parts.push(`mostly ${props.nameFor(m.topLanguageId)}`)
  return parts.join(', ')
})

// ---- painting
let level = Infinity
let frame = 0
let raf = 0

function paint() {
  const el = canvas.value
  if (!el) return
  const ctx = el.getContext('2d')
  const rows = jarPixels(model.value, { level, active: props.active, frame })
  const { width, height } = model.value.geometry
  const img = ctx.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = rows[y][x]
      if (!c) continue
      const i = (y * width + x) * 4
      img.data[i] = parseInt(c.slice(1, 3), 16)
      img.data[i + 1] = parseInt(c.slice(3, 5), 16)
      img.data[i + 2] = parseInt(c.slice(5, 7), 16)
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function pour() {
  cancelAnimationFrame(raf)
  const top = model.value.topLevel
  if (reducedMotion() || !top) { level = Infinity; paint(); return }
  const DURATION = 1100
  const start = performance.now()
  const step = (now) => {
    const t = Math.min(1, (now - start) / DURATION)
    // Ease in-out: a trickle, a steady pour, then the last grains settle.
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    level = t >= 1 ? Infinity : top * e
    frame++
    paint()
    if (t < 1) raf = requestAnimationFrame(step)
  }
  level = 0
  raf = requestAnimationFrame(step)
}

onMounted(pour)
onBeforeUnmount(() => cancelAnimationFrame(raf))
// New period: pour again. Hovering a legend row: repaint the current frame.
watch(() => [props.range?.start, props.range?.end], pour)
watch(() => [model.value, props.active], () => { if (level === Infinity) paint() })
</script>

<style scoped>
.sand-jar {
  width: 180px; /* 3 CSS px per logical pixel, close to the plot's density */
}
.sand-jar__canvas {
  display: block;
  width: 100%;
  height: auto;
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
.jar-num {
  font-family: Archivo, sans-serif;
  font-weight: 800;
  font-stretch: 112%;
  font-size: 17px;
  color: #1b211d;
  font-variant-numeric: tabular-nums;
}
.jar-cap {
  font-size: 11px;
  color: #56645a;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-weight: 600;
}
</style>
