<template>
  <div class="animate-fade-up">
    <!-- Header: title, one status line, one primary action. -->
    <div class="mb-6">
      <h1 class="pp-h1">Words</h1>
      <p v-if="words.length" class="text-[13px] text-muted mt-1.5 tabular-nums">{{ statusLine }}</p>
      <p v-else class="text-[13px] text-muted mt-1.5">
        Save words you meet while studying. Each one comes back for a quick review, often at first and then less as you learn it.
      </p>

      <div v-if="languages.length" class="flex items-center gap-2 flex-wrap mt-4">
        <button
          v-if="scopeDueIds.length"
          type="button"
          @click="startReview"
          class="gp-btn-primary px-4 py-2 text-sm inline-flex items-center gap-1.5 flex-shrink-0"
        >
          <Droplets :size="14" />
          {{ reviewLabel }}
        </button>
        <template v-else-if="filterActive && dueCount">
          <span class="text-xs text-stone-500">Nothing to review in {{ scopeName }}.</span>
          <button
            type="button"
            @click="$emit('review', null)"
            class="gp-btn-ghost px-4 py-2 text-sm inline-flex items-center gap-1.5 flex-shrink-0"
          >
            <Droplets :size="14" />
            Review all {{ dueCount }}
          </button>
        </template>
        <button
          type="button"
          @click="$emit('add-word', languageFilter)"
          :class="words.length ? 'gp-btn-ghost' : 'gp-btn-primary'"
          class="px-4 py-2 text-sm inline-flex items-center gap-1.5 flex-shrink-0"
        >
          <Plus :size="14" />
          {{ words.length ? 'Add a word' : 'Add your first word' }}
        </button>
        <button
          type="button"
          @click="showScan = true"
          class="gp-btn-ghost px-4 py-2 text-sm inline-flex items-center gap-1.5 flex-shrink-0"
        >
          <Camera :size="14" />
          Scan a page
        </button>
      </div>
    </div>

    <!-- No tracked languages: words need a language to belong to. -->
    <div v-if="!languages.length" class="gp-card gp-pad text-center text-stone-500 py-10">
      <Leaf class="w-10 h-10 mx-auto mb-3 opacity-40" />
      <p class="text-sm">Add a language to your garden first. Words need a bed to grow in.</p>
    </div>

    <template v-else>
      <div v-if="!loaded && !loadError" class="text-center py-10 text-stone-400">
        <Leaf class="w-10 h-10 mx-auto mb-3 opacity-50 animate-breathe" />
        <p class="text-sm">Gathering your words…</p>
      </div>
      <div v-else-if="loadError" class="gp-card gp-pad text-center text-stone-500 max-w-sm mx-auto">
        <p class="text-sm mb-3">We couldn't load your words.</p>
        <button @click="retryLoad" class="gp-btn-primary px-5 py-2 text-sm">Try again</button>
      </div>
      <WordList
        v-else-if="words.length"
        :words="words"
        :languages="languages"
        :source-titles="sourceTitles"
        :advanced-ids="advancedIds"
        v-model:language-filter="languageFilter"
        v-model:tag-filter="tagFilter"
        @update="onUpdate"
        @remove="confirmRemove"
        @bulk-remove="onBulkRemove"
      />
    </template>

    <ScanPageModal
      :visible="showScan"
      :languages="languages"
      :entries="entries"
      @close="showScan = false"
    />

    <ConfirmDialog
      :visible="showRemoveConfirm"
      title="Remove word?"
      :message="`This removes “${removeTarget?.term ?? ''}” and its review history. This cannot be undone.`"
      confirm-label="Remove"
      danger
      @confirm="executeRemove"
      @cancel="cancelRemove"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Leaf, Droplets, Camera, Plus } from 'lucide-vue-next'
import { useVocab } from '../../composables/useVocab.js'
import { dueWords } from '../../lib/srs.js'
import { dueForecast } from '../../lib/vocabStats.js'
import { useBooks } from '../../composables/useBooks.js'
import { useToast } from '../../composables/useToast.js'
import WordList from './WordList.vue'
import ScanPageModal from './ScanPageModal.vue'
import ConfirmDialog from '../ConfirmDialog.vue'

const props = defineProps({
  // Tracked languages + study entries, passed by App.vue (no new reads).
  languages: { type: Array, default: () => [] },
  entries: { type: Array, default: () => [] },
  // Word ids that grew a stage in the review that just closed. The list
  // flashes them once.
  advancedIds: { type: Set, default: () => new Set() },
})

// Review and capture are hosted by App.vue so My Garden can open them too.
// `review` carries the word ids to review, or null for everything due.
// `add-word` carries a language id to preselect, or null.
const emit = defineEmits(['review', 'add-word'])

const { words, loaded, loadError, dueCount, retryLoad, updateWord, removeWord, removeWords } = useVocab()

// Source books resolve to titles in memory (soft references: a removed book
// resolves to nothing).
const { savedBooks } = useBooks()
const sourceTitles = computed(() => {
  const map = {}
  for (const b of savedBooks.value) map[b.id] = b.title
  return map
})

// List filters. The Review button follows them, so "Review 4 · Spanish ·
// kitchen" reviews exactly what's showing.
const languageFilter = ref(null)
const tagFilter = ref(null)
// A tag from another language's words would be a stale selection.
watch(languageFilter, () => { tagFilter.value = null })

const filterActive = computed(() => Boolean(languageFilter.value || tagFilter.value))
const languageName = computed(() =>
  languageFilter.value ? props.languages.find((l) => l.id === languageFilter.value)?.name || languageFilter.value : ''
)
const scopeName = computed(() => [languageName.value, tagFilter.value ? `“${tagFilter.value}”` : ''].filter(Boolean).join(' · '))

const scopeDueIds = computed(() =>
  dueWords(words.value)
    .filter((w) => !languageFilter.value || w.languageId === languageFilter.value)
    .filter((w) => !tagFilter.value || (w.tags || []).includes(tagFilter.value))
    .map((w) => w.id)
)

const reviewLabel = computed(() => {
  const base = `Review ${scopeDueIds.value.length}`
  return filterActive.value ? `${base} · ${scopeName.value}` : base
})

function startReview() {
  emit('review', filterActive.value ? scopeDueIds.value.slice() : null)
}

const statusLine = computed(() => {
  const n = words.value.length
  const parts = [`${n} ${n === 1 ? 'word' : 'words'}`]
  if (dueCount.value) {
    parts.push(`${dueCount.value} to review`)
  } else {
    parts.push('all caught up')
    const { dueTomorrow, dueThisWeek } = dueForecast(words.value)
    if (dueTomorrow) parts.push(`${dueTomorrow} due tomorrow`)
    else if (dueThisWeek) parts.push(`${dueThisWeek} due this week`)
  }
  return parts.join(' · ')
})

const showScan = ref(false)
const toast = useToast()

// Renaming a word to match another in the same language is rejected by
// useVocab.updateWord(). The edit form already closed, so say why.
async function onUpdate({ id, updates }) {
  const result = await updateWord(id, updates)
  if (result?.duplicate) {
    toast.error(`"${result.existing.term}" is already in your words.`)
  }
}

const removeTarget = ref(null)
const showRemoveConfirm = ref(false)
function confirmRemove(word) {
  removeTarget.value = word
  showRemoveConfirm.value = true
}
function cancelRemove() {
  removeTarget.value = null
  showRemoveConfirm.value = false
}
async function executeRemove() {
  if (removeTarget.value) await removeWord(removeTarget.value.id)
  removeTarget.value = null
  showRemoveConfirm.value = false
}

// useVocab owns the optimistic state, rollback and error toast.
async function onBulkRemove(ids) {
  if (!Array.isArray(ids) || !ids.length) return
  const n = ids.length
  const result = await removeWords(ids)
  if (result?.error) return
  toast.show(`Removed ${n} ${n === 1 ? 'word' : 'words'}.`, 'success', 3500)
}
</script>
