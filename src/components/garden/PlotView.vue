<template>
  <canvas
    ref="canvasEl"
    :width="PLOT.w"
    :height="PLOT.h"
    class="block w-full h-auto plot-canvas"
    :class="{ 'cursor-pointer': interactive }"
    :style="{ aspectRatio: `${PLOT.w} / ${PLOT.h}` }"
    role="img"
    :aria-label="ariaLabel"
    @click="onClick"
  ></canvas>
</template>

<script setup>
// Dumb canvas renderer for one plot scene. Owns only the 2-frame animation
// tick (paused under prefers-reduced-motion) and sprite preloading. When
// `interactive`, clicks are reported as grid cells: { x: col, y: row }, or
// { x, y: -1 } for a click in the sky.
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { PLOT } from '../../lib/plotScene.js'
import { drawPlot, spriteKeysFor } from '../../lib/plotRenderer.js'
import { loadSprites } from '../../lib/spriteAtlas.js'

const props = defineProps({
  scene: { type: Object, required: true },
  interactive: { type: Boolean, default: false },
  highlight: { type: String, default: null },
  ariaLabel: { type: String, default: 'Garden plot' },
  // Bump to play the one-shot watering animation (a session was logged).
  waterNonce: { type: Number, default: 0 },
})
const emit = defineEmits(['cell'])

const canvasEl = ref(null)
defineExpose({ canvasEl })

// ~8 fps pixel-art loop: sway, clouds, weather and critters advance on
// `tick`. Paused when the canvas is off-screen or the tab is hidden, and not
// started at all under prefers-reduced-motion (the plot draws once).
const FPS_MS = 125
const WATER_MS = 2200
let tick = 0
let timer = null
let visible = true
let effectStart = null
let io = null

function effectNow() {
  if (effectStart == null) return null
  const t = (performance.now() - effectStart) / WATER_MS
  if (t >= 1) { effectStart = null; return null }
  return { kind: 'water', t }
}

function draw() {
  const ctx = canvasEl.value?.getContext('2d')
  if (ctx) drawPlot(ctx, props.scene, { tick, highlight: props.highlight, effect: effectNow() })
}

async function drawWithSprites() {
  draw()
  await loadSprites(spriteKeysFor(props.scene))
  draw()
}

watch(() => [props.scene, props.highlight], drawWithSprites)

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

watch(() => props.waterNonce, (n, prev) => {
  if (!n || n === prev || reduceMotion()) return
  effectStart = performance.now()
  // Smoother frames for the one-shot than the ambient 8 fps loop.
  const once = setInterval(() => { draw(); if (effectStart == null) clearInterval(once) }, 50)
})

function loop() {
  if (visible && !document.hidden) {
    tick++
    draw()
  }
}

onMounted(() => {
  drawWithSprites()
  if (reduceMotion()) return
  timer = setInterval(loop, FPS_MS)
  if (typeof IntersectionObserver !== 'undefined' && canvasEl.value) {
    io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(canvasEl.value)
  }
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  io?.disconnect()
})

function onClick(event) {
  if (!props.interactive || !canvasEl.value) return
  const rect = canvasEl.value.getBoundingClientRect()
  const lx = ((event.clientX - rect.left) / rect.width) * PLOT.w
  const ly = ((event.clientY - rect.top) / rect.height) * PLOT.h
  const x = Math.min(PLOT.cols - 1, Math.max(0, Math.floor(lx / PLOT.tile)))
  const y = ly < PLOT.groundTop ? -1 : Math.min(PLOT.rows - 1, Math.floor((ly - PLOT.groundTop) / PLOT.tile))
  emit('cell', { x, y })
}
</script>

<style scoped>
.plot-canvas {
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
</style>
