<template>
  <!-- Slim modal shell around WordCaptureForm. Used by the Words tab, the
       My Garden review card and the Reading card's "Add a word" on a book. -->
  <Teleport to="body">
    <div class="fixed inset-0 z-50 overflow-y-auto" @keydown.esc="$emit('close')">
      <div class="fixed inset-0 bg-ink/40 animate-fade-up" @click="$emit('close')"></div>
      <div class="relative min-h-full flex items-start sm:items-center justify-center p-4 sm:py-12" @click.self="$emit('close')">
        <div class="relative w-full max-w-lg animate-grow-in" role="dialog" aria-modal="true" aria-label="Add a word">
          <div class="flex items-center justify-between mb-2 px-1">
            <p class="text-xs text-stone-500 truncate">
              <template v-if="sourceTitle">A word from <span class="font-medium text-stone-700">{{ sourceTitle }}</span></template>
            </p>
            <button
              @click="$emit('close')"
              class="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors flex-shrink-0"
              aria-label="Close"
            >
              <X :size="15" />
            </button>
          </div>
          <WordCaptureForm
            :languages="languages"
            :entries="entries"
            :preset-language-id="presetLanguageId"
            :source-book-id="sourceBookId"
            @added="$emit('added', $event)"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { X } from 'lucide-vue-next'
import WordCaptureForm from './WordCaptureForm.vue'

defineProps({
  languages: { type: Array, default: () => [] },
  entries: { type: Array, default: () => [] },
  presetLanguageId: { type: String, default: null },
  sourceBookId: { type: String, default: null },
  // Shown as "A word from {title}" when capturing from a book.
  sourceTitle: { type: String, default: null },
})

defineEmits(['close', 'added'])
</script>
