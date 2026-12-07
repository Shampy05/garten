<template>
  <!-- Words due for review, on My Garden. Renders nothing when nothing is
       due, so a tended garden stays quiet. -->
  <section v-if="dueCount > 0" class="gp-card px-3 py-3 sm:px-4 mb-4" aria-labelledby="words-due-title">
    <div class="flex items-center gap-3">
      <Leaf :size="16" class="text-garden-600 flex-shrink-0" aria-hidden="true" />
      <div class="flex-1 min-w-0">
        <p id="words-due-title" class="text-sm font-semibold text-ink">
          {{ dueCount }} {{ dueCount === 1 ? 'word' : 'words' }} to review
        </p>
        <p class="text-xs text-muted mt-0.5">
          About {{ minutes }} min. Counts as vocabulary time.
        </p>
      </div>
      <button
        type="button"
        @click="$emit('review')"
        class="gp-btn-primary px-4 py-2 text-sm flex-shrink-0"
      >
        Review
      </button>
    </div>
    <div class="flex items-center gap-x-3 gap-y-1 flex-wrap mt-2 pl-7">
      <span
        v-for="l in byLanguage"
        :key="l.id"
        class="inline-flex items-center gap-1 text-[11px] text-stone-500"
      >
        <span class="w-1.5 h-1.5 rounded-full" :style="{ backgroundColor: l.color || '#a8a29e' }" aria-hidden="true"></span>
        {{ l.name }} {{ l.count }}
      </span>
      <button
        type="button"
        @click="$emit('add-word')"
        class="text-[11px] text-garden-700 hover:text-ink hover:underline underline-offset-2 ml-auto"
      >
        Add a word
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { Leaf } from 'lucide-vue-next'
import { useVocab } from '../../composables/useVocab.js'
import { dueWords } from '../../lib/srs.js'
import { estimateMinutes, ROUND_SIZE } from '../../lib/reviewTime.js'

const props = defineProps({
  languages: { type: Array, default: () => [] },
})

defineEmits(['review', 'add-word'])

const { words, dueCount } = useVocab()

// Time for the first round. A round is capped at ROUND_SIZE cards.
const minutes = computed(() => estimateMinutes(Math.min(dueCount.value, ROUND_SIZE)))

const byLanguage = computed(() => {
  const counts = new Map()
  for (const w of dueWords(words.value)) counts.set(w.languageId, (counts.get(w.languageId) || 0) + 1)
  const langById = new Map(props.languages.map((l) => [l.id, l]))
  return [...counts.entries()]
    .map(([id, count]) => ({ id, count, name: langById.get(id)?.name || id, color: langById.get(id)?.color || null }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
})
</script>
