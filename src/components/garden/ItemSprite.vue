<template>
  <canvas
    ref="el"
    :width="size.w"
    :height="size.h"
    class="item-sprite block"
    :style="{ width: `${size.w * scale}px`, height: `${size.h * scale}px` }"
    aria-hidden="true"
  ></canvas>
</template>

<script setup>
// A single decoration sprite at an integer scale, for the tray and shop.
import { ref, computed, watch, onMounted } from 'vue'
import { spriteSize, loadSprite } from '../../lib/spriteAtlas.js'
import { drawItemPreview } from '../../lib/plotRenderer.js'

const props = defineProps({
  itemKey: { type: String, required: true },
  scale: { type: Number, default: 2 },
})

const el = ref(null)
const key = computed(() => 'item_' + props.itemKey)
const size = computed(() => spriteSize(key.value))

async function draw() {
  const ctx = el.value?.getContext('2d')
  if (!ctx) return
  drawItemPreview(ctx, key.value)
  await loadSprite(key.value)
  drawItemPreview(ctx, key.value)
}

onMounted(draw)
watch(key, draw)
</script>

<style scoped>
.item-sprite {
  image-rendering: crisp-edges;
  image-rendering: pixelated;
}
</style>
