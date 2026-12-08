<template>
  <!-- Books being read now, on My Garden. Renders nothing when you're not
       reading anything: the "library" only exists while a book is open. -->
  <section v-if="books.length" class="gp-card px-3 py-3 sm:px-4 mb-4" aria-labelledby="reading-now-title">
    <div class="flex items-center justify-between gap-3 mb-2.5">
      <h3 id="reading-now-title" class="text-sm font-semibold text-ink inline-flex items-center gap-2">
        <BookOpen :size="15" class="text-garden-600" aria-hidden="true" />
        Reading
      </h3>
      <button
        type="button"
        class="text-[11px] text-garden-700 hover:text-ink hover:underline underline-offset-2"
        @click="$emit('start-book', null)"
      >
        Start a book
      </button>
    </div>

    <ul class="space-y-3">
      <li v-for="b in shownRows" :key="b.book.id" class="flex gap-3">
        <div class="w-10 flex-shrink-0 bg-stone-100 overflow-hidden flex items-center justify-center" style="height: 3.75rem">
          <img v-if="b.book.coverUrl" :src="b.book.coverUrl" alt="" class="w-full h-full object-cover" loading="lazy" />
          <BookOpen v-else :size="14" class="text-stone-400" />
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-baseline justify-between gap-2">
            <p class="text-sm font-medium text-ink truncate" style="unicode-bidi: plaintext">{{ b.book.title }}</p>
            <!-- Tap the counter to correct it (pages read away from the app):
                 a page or a percentage, Enter/blur saves, Esc cancels. -->
            <form
              v-if="editingId === b.book.id"
              class="font-mono text-[11px] text-muted tabular-nums flex-shrink-0 inline-flex items-baseline gap-1"
              @submit.prevent="savePage(b)"
            >
              <label :for="`page-${b.book.id}`">p.</label>
              <input
                :id="`page-${b.book.id}`"
                ref="pageInput"
                v-model="draft"
                type="text"
                enterkeyhint="done"
                autocomplete="off"
                :placeholder="b.total ? 'or %' : ''"
                :aria-label="`Current page in ${b.book.title}${b.total ? ', or a percentage' : ''}`"
                class="w-12 border-b border-ink bg-transparent text-ink text-right text-[16px] sm:text-[11px] leading-none px-0.5 focus:outline-none"
                @blur="savePage(b)"
                @keydown.esc.prevent="editingId = null"
              />
              <template v-if="b.total">/ {{ b.total }}</template>
            </form>
            <button
              v-else
              type="button"
              class="font-mono text-[11px] text-muted tabular-nums flex-shrink-0 underline decoration-dotted decoration-line underline-offset-[3px] hover:text-ink hover:decoration-ink"
              :title="`Update your page in ${b.book.title}`"
              @click="editPage(b)"
            >
              p. {{ b.page }}<template v-if="b.total"> / {{ b.total }}</template>
            </button>
          </div>

          <div v-if="b.total" class="h-1 bg-stone-200 mt-1 overflow-hidden" aria-hidden="true">
            <div class="h-full" :style="{ width: b.pct + '%', backgroundColor: b.color }"></div>
          </div>

          <p v-if="b.ease" class="text-[11px] text-muted mt-1 truncate" :title="EASE_HINT">{{ b.ease }}</p>

          <div class="flex items-center gap-x-3 gap-y-1 flex-wrap mt-1.5 text-[11px]">
            <button
              v-if="b.dueIds.length"
              type="button"
              class="font-semibold text-garden-700 hover:text-ink"
              :title="`Review the due words you found in ${b.book.title}`"
              @click="$emit('review', b.dueIds)"
            >
              Review {{ b.dueIds.length }} {{ b.dueIds.length === 1 ? 'word' : 'words' }}
            </button>
            <button type="button" class="text-garden-700 hover:text-ink" :disabled="!b.language" @click="$emit('add-word', b.book, b.language)">
              Add a word
            </button>
            <button type="button" class="text-garden-700 hover:text-ink" :disabled="!b.language" @click="$emit('scan-page', b.book, b.language)">
              Scan a page
            </button>
            <span class="ml-auto inline-flex gap-3">
              <button type="button" class="text-muted hover:text-ink" @click="$emit('finish', b.book)">Finished</button>
              <button type="button" class="text-muted hover:text-ink" @click="$emit('set-aside', b.book)">Set aside</button>
            </span>
          </div>
        </div>
      </li>
    </ul>

    <button
      v-if="hiddenCount"
      type="button"
      class="mt-3 text-[11px] text-garden-700 hover:text-ink hover:underline underline-offset-2"
      :aria-expanded="showAll"
      @click="showAll = !showAll"
    >
      {{ showAll ? 'Show fewer' : `Show ${hiddenCount} more` }}
    </button>
  </section>
</template>

<script setup>
// Pages move when you log a reading session with the book (LogSheet); the
// page counter is also tappable to catch up on reading you didn't log (no
// study time is added). Beyond that the card adds what a book tracker can't: new words met per page (falling as your reading gets
// easier), a review of the words this book gave you, and quick capture.
import { computed, ref, nextTick } from 'vue'
import { BookOpen } from 'lucide-vue-next'
import { useBooks } from '../../composables/useBooks.js'
import { useVocab } from '../../composables/useVocab.js'
import {
  currentBooks, languageForBook, easeLine, dueWordIdsFromBook, parsePageInput,
} from '../../lib/bookStats.js'

const props = defineProps({
  languages: { type: Array, default: () => [] },
})
const emit = defineEmits(['start-book', 'review', 'add-word', 'scan-page', 'finish', 'set-aside'])

const EASE_HINT = 'Words you added from this book, per page read. It falls as reading gets easier.'

const { savedBooks, readingProgress, updateRecord } = useBooks()
const { words } = useVocab()

// Most recently updated first; past VISIBLE_BOOKS the rest wait behind
// "Show N more" so a long nightstand doesn't bury My Garden.
const VISIBLE_BOOKS = 3
const showAll = ref(false)
const books = computed(() => currentBooks(savedBooks.value, readingProgress.value))

const rows = computed(() => {
  const data = { words: words.value, progress: readingProgress.value }
  return books.value.map((book) => {
    const total = Number(book.record?.totalPages) || 0
    const page = Number(book.record?.currentPage) || 0
    const language = languageForBook(book, props.languages)
    return {
      book,
      total,
      page,
      pct: total ? Math.min(100, Math.round((page / total) * 100)) : 0,
      language,
      color: language?.color || '#56645a',
      ease: easeLine(book, savedBooks.value, data),
      dueIds: dueWordIdsFromBook(words.value, book.id),
    }
  })
})

// Inline page correction. Moving forward goes through updateRecord, which
// records the jump as reading progress (pages, no minutes); moving back is a
// plain correction. Reaching the last page is the Finished action instead.
const editingId = ref(null)
const draft = ref('')
const pageInput = ref(null)
const editPage = async (b) => {
  editingId.value = b.book.id
  draft.value = String(b.page || '')
  await nextTick()
  const el = Array.isArray(pageInput.value) ? pageInput.value[0] : pageInput.value
  el?.focus()
  el?.select()
}
const savePage = (b) => {
  if (editingId.value !== b.book.id) return
  editingId.value = null
  const page = parsePageInput(draft.value, b.total)
  if (page == null || page === b.page) return
  if (b.total && page >= b.total) return emit('finish', b.book)
  updateRecord(b.book.id, { currentPage: page })
}

const shownRows = computed(() => (showAll.value ? rows.value : rows.value.slice(0, VISIBLE_BOOKS)))
const hiddenCount = computed(() => Math.max(0, rows.value.length - VISIBLE_BOOKS))
</script>
