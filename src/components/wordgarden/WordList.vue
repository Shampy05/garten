<template>
  <div class="space-y-4">
    <!-- Toolbar: search + select. -->
    <div class="flex items-center gap-2">
      <div class="relative flex-1 min-w-0">
        <Search :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none" aria-hidden="true" />
        <input
          v-model="query"
          type="search"
          class="gp-input pl-8"
          placeholder="Search words or meanings"
          aria-label="Search words or meanings"
        />
      </div>
      <button
        v-if="visible.length > 1 && !selectMode"
        type="button"
        @click="enterSelectMode"
        class="gp-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1.5 flex-shrink-0"
      >
        <CheckSquare :size="12" />
        Select
      </button>
    </div>

    <!-- Language filter: only worth showing with 2+ languages. -->
    <div v-if="languagesPresent.length > 1" class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by language">
      <button
        type="button"
        @click="setLanguage(null)"
        class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
        :class="!languageFilter ? 'bg-stone-800 text-white' : 'bg-white border border-line text-stone-600 hover:border-stone-300'"
        :aria-pressed="!languageFilter"
      >
        All
      </button>
      <button
        v-for="lang in languagesPresent"
        :key="lang.id"
        type="button"
        @click="setLanguage(lang.id)"
        class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors inline-flex items-center gap-1.5"
        :class="languageFilter === lang.id ? 'bg-garden-600 text-white' : 'bg-white border border-line text-stone-600 hover:border-stone-300'"
        :aria-pressed="languageFilter === lang.id"
      >
        <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: lang.color || '#a8a29e' }" aria-hidden="true"></span>
        {{ lang.name }}
        <span class="tabular-nums opacity-70">{{ lang.count }}</span>
      </button>
    </div>

    <!-- Tag filter: themed sets ("kitchen"), within the current language. -->
    <div v-if="tagsPresent.length" class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by tag">
      <button
        type="button"
        @click="setTag(null)"
        class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
        :class="!tagFilter ? 'bg-stone-800 text-white' : 'bg-white border border-line text-stone-600 hover:border-stone-300'"
        :aria-pressed="!tagFilter"
      >
        All tags
      </button>
      <button
        v-for="t in tagsPresent"
        :key="t.tag"
        type="button"
        @click="setTag(tagFilter === t.tag ? null : t.tag)"
        class="px-2.5 py-1 rounded-lg text-xs font-medium transition-colors"
        :class="tagFilter === t.tag ? 'bg-garden-600 text-white' : 'bg-white border border-line text-stone-600 hover:border-stone-300'"
        :aria-pressed="tagFilter === t.tag"
      >
        {{ t.tag }} <span class="tabular-nums opacity-70">{{ t.count }}</span>
      </button>
    </div>

    <p v-if="!visible.length" class="text-sm text-stone-500 py-6 text-center">
      <template v-if="query.trim()">No words match “{{ query.trim() }}”.</template>
      <template v-else>No words here yet.</template>
    </p>

    <!-- To review: everything due now, new words included. -->
    <section v-if="toReview.length" aria-labelledby="words-to-review">
      <h2 id="words-to-review" class="gp-label mb-2 flex items-center gap-2">
        To review <span class="tabular-nums text-stone-400">{{ toReview.length }}</span>
      </h2>
      <div class="space-y-2">
        <WordRow
          v-for="word in toReview"
          :key="word.id"
          v-bind="rowProps(word)"
          @update="$emit('update', $event)"
          @remove="$emit('remove', $event)"
          @toggle="onWordToggle(word)"
          @enter-select="onEnterSelect(word)"
          @filter-tag="setTag"
        />
      </div>
    </section>

    <!-- Learned: resting until their next review, soonest first. -->
    <section v-if="learned.length" aria-labelledby="words-learned">
      <h2 id="words-learned" class="gp-label mb-2 flex items-center gap-2">
        Learned <span class="tabular-nums text-stone-400">{{ learned.length }}</span>
      </h2>
      <div class="space-y-2">
        <WordRow
          v-for="word in learnedShown"
          :key="word.id"
          v-bind="rowProps(word)"
          size="lg"
          @update="$emit('update', $event)"
          @remove="$emit('remove', $event)"
          @toggle="onWordToggle(word)"
          @enter-select="onEnterSelect(word)"
          @filter-tag="setTag"
        />
      </div>
      <button
        v-if="learned.length > learnedShown.length"
        type="button"
        @click="learnedLimit += LEARNED_PAGE"
        class="mt-2 text-xs text-stone-500 hover:text-stone-800"
      >
        Show {{ Math.min(LEARNED_PAGE, learned.length - learnedShown.length) }} more
      </button>
    </section>

    <!-- Multi-select action bar, pinned to the bottom of the screen. -->
    <Transition name="rise">
      <div
        v-if="selectMode"
        class="fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-4 pointer-events-none"
      >
        <div class="gp-card flex items-center gap-2 px-3 py-2 max-w-md w-full pointer-events-auto">
          <span class="text-sm text-stone-700 tabular-nums flex-1 min-w-0">
            <span class="font-semibold">{{ selectedIds.size }}</span> selected
          </span>
          <button
            v-if="selectedIds.size < visible.length"
            type="button"
            @click="selectAllVisible"
            class="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-800 transition-colors"
          >
            Select all ({{ visible.length }})
          </button>
          <button
            type="button"
            @click="exitSelectMode"
            class="px-3 py-1.5 text-xs font-medium text-stone-600 hover:text-stone-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            :disabled="!selectedIds.size"
            @click="confirmBulkRemove"
            class="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 inline-flex items-center gap-1"
          >
            <Trash2 :size="12" />
            Remove
          </button>
        </div>
      </div>
    </Transition>

    <ConfirmDialog
      :visible="showBulkConfirm"
      :title="`Remove ${bulkConfirmIds.length} ${bulkConfirmIds.length === 1 ? 'word' : 'words'}?`"
      :message="`This removes ${bulkConfirmIds.length === 1 ? 'it' : 'them'} and ${bulkConfirmIds.length === 1 ? 'its' : 'their'} review history. This cannot be undone.`"
      confirm-label="Remove"
      danger
      @confirm="executeBulkRemove"
      @cancel="showBulkConfirm = false"
    />
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { Search, CheckSquare, Trash2 } from 'lucide-vue-next'
import { isDue, dueWords } from '../../lib/srs.js'
import { codeForName } from '../../lib/bookLanguages.js'
import WordRow from './WordRow.vue'
import ConfirmDialog from '../ConfirmDialog.vue'

const props = defineProps({
  words: { type: Array, default: () => [] },
  // Tracked languages ({ id, name, color }) for chip labels/colours.
  languages: { type: Array, default: () => [] },
  // sourceBookId → title, resolved by the parent (soft references).
  sourceTitles: { type: Object, default: () => ({}) },
  // Filters are owned by the parent (v-model) because its Review button
  // follows them. null = no filter.
  languageFilter: { type: String, default: null },
  tagFilter: { type: String, default: null },
  // Word ids that just grew a stage in review: flashed once.
  advancedIds: { type: Set, default: () => new Set() },
})

const emit = defineEmits(['update', 'remove', 'bulk-remove', 'update:languageFilter', 'update:tagFilter'])

const LEARNED_PAGE = 20

const langById = computed(() => new Map(props.languages.map((l) => [l.id, l])))

function rowProps(word) {
  const lang = langById.value.get(word.languageId)
  return {
    word,
    justAdvanced: props.advancedIds.has(word.id),
    selectMode: selectMode.value,
    selected: selectedIds.has(word.id),
    languageColor: lang?.color || null,
    // ISO 639-1 for the Wiktionary lookup; null when the language was deleted.
    languageCode: lang ? codeForName(lang.name) : null,
    // Name decides which grammatical genders (if any) the edit form offers.
    languageName: lang?.name || null,
    sourceTitle: props.sourceTitles[word.sourceBookId] || null,
  }
}

function setLanguage(id) {
  emit('update:languageFilter', id)
}
function setTag(tag) {
  emit('update:tagFilter', tag)
}

// Languages that have words, with counts. A deleted language still shows
// under its raw id so its words stay reachable.
const languagesPresent = computed(() => {
  const counts = new Map()
  for (const w of props.words) counts.set(w.languageId, (counts.get(w.languageId) || 0) + 1)
  return [...counts.entries()]
    .map(([id, count]) => ({
      id,
      count,
      name: langById.value.get(id)?.name || id,
      color: langById.value.get(id)?.color || null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
})

const languageScoped = computed(() =>
  props.words.filter((w) => !props.languageFilter || w.languageId === props.languageFilter)
)

// Tags within the current language scope, so switching language never
// leaves another language's tag chip behind.
const tagsPresent = computed(() => {
  const counts = new Map()
  for (const w of languageScoped.value) {
    for (const tag of w.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1)
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag))
})

const query = ref('')
const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return languageScoped.value
    .filter((w) => !props.tagFilter || (w.tags || []).includes(props.tagFilter))
    .filter((w) => !q || w.term.toLowerCase().includes(q) || (w.meaning || '').toLowerCase().includes(q))
})

// Same order the review uses: most overdue first.
const toReview = computed(() => dueWords(visible.value))
const learned = computed(() =>
  visible.value
    .filter((w) => !isDue(w))
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)) || a.term.localeCompare(b.term))
)

const learnedLimit = ref(LEARNED_PAGE)
const learnedShown = computed(() => learned.value.slice(0, learnedLimit.value))
watch([() => props.languageFilter, () => props.tagFilter, query], () => { learnedLimit.value = LEARNED_PAGE })

// ── Multi-select ─────────────────────────────────────────────────────
const selectMode = ref(false)
const selectedIds = reactive(new Set())

function enterSelectMode() {
  selectMode.value = true
  selectedIds.clear()
}
function exitSelectMode() {
  selectMode.value = false
  selectedIds.clear()
}
function onEnterSelect(word) {
  selectMode.value = true
  selectedIds.add(word.id)
}
function onWordToggle(word) {
  selectMode.value = true
  if (selectedIds.has(word.id)) selectedIds.delete(word.id)
  else selectedIds.add(word.id)
  if (selectedIds.size === 0) selectMode.value = false
}
function selectAllVisible() {
  for (const w of visible.value) selectedIds.add(w.id)
}

const showBulkConfirm = ref(false)
const bulkConfirmIds = ref([])
function confirmBulkRemove() {
  if (!selectedIds.size) return
  bulkConfirmIds.value = [...selectedIds]
  showBulkConfirm.value = true
}
function executeBulkRemove() {
  showBulkConfirm.value = false
  if (!bulkConfirmIds.value.length) return
  emit('bulk-remove', bulkConfirmIds.value)
  // useVocab.removeWords is the source of truth and rolls back on error.
  selectedIds.clear()
  selectMode.value = false
}
</script>
