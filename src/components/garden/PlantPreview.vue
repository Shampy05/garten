<template>
  <canvas
    ref="el"
    width="32"
    height="48"
    class="plant-preview block"
    :style="{ width: `${32 * scale}px`, height: `${48 * scale}px` }"
    aria-hidden="true"
  ></canvas>
</template>

<script setup>
// One plant (species × stage × colour) on a transparent canvas, for the
// Style picker.
import { ref, watch, onMounted } from 'vue'
import { drawPlantPreview } from '../../lib/plotRenderer.js'

const props = defineProps({
  flower: { type: String, required: true },
  color: { type: String, default: '#16a34a' },
  stage: { type: String, default: 'bloom' },
  scale: { type: Number, default: 2 },
})
const el = ref(null)
function draw() {
  const ctx = el.value?.getContext('2d')
  if (ctx) drawPlantPreview(ctx, props)
}
onMounted(draw)
watch(() => [props.flower, props.color, props.stage], draw)
</script>

<style scoped>
.plant-preview {
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
</style>
