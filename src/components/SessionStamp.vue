<template>
  <!-- A logged session pressed onto the page as an entry stamp in its
       language's ink: a mono caption, the duration, and an ink bar whose
       length is the session's share of two hours. -->
  <div
    class="pp-session-stamp"
    :style="{ color, borderColor: color, '--r': tilt }"
  >
    <span class="block truncate" style="unicode-bidi: plaintext">{{ top }}</span>
    <div class="flex items-center gap-2 mt-0.5 min-h-[1.25rem]">
      <span class="tabular-nums truncate min-w-0" style="unicode-bidi: plaintext">{{ bottom }}</span>
      <span class="ml-auto flex-shrink-0"><slot name="actions" /></span>
    </div>
    <i
      v-if="minutes > 0"
      class="block h-[5px] mt-1.5"
      :style="{ width: `${Math.max(6, Math.min(100, (minutes / 120) * 100))}%`, backgroundColor: color }"
      aria-hidden="true"
    ></i>
    <p v-if="note" class="pp-stamp-note">{{ note }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  color: { type: String, required: true },
  top: { type: String, required: true },
  bottom: { type: String, default: '' },
  minutes: { type: Number, default: 0 },
  note: { type: String, default: '' },
  // Position in its row, so neighbours tilt alternately like hand stamping.
  index: { type: Number, default: 0 },
})

const tilt = computed(() => ['-1.5deg', '1deg', '-0.5deg', '1.5deg'][props.index % 4])
</script>
