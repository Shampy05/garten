<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[80] flex items-end sm:items-center justify-center px-0 sm:px-4">
      <div class="absolute inset-0 bg-ink/40" @click="close"></div>
      <div
        class="relative bg-paper rounded-t-2xl sm:rounded-2xl shadow-xl border border-ink w-full max-w-md z-10 max-h-[88vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="start-book-title"
      >
        <div class="flex items-center justify-between p-4 border-b border-line">
          <h3 id="start-book-title" class="gp-title">{{ picked ? 'Where are you?' : 'Start a book' }}</h3>
          <button @click="close" class="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors" aria-label="Close">
            <X :size="18" />
          </button>
        </div>

        <!-- Step 1: find it -->
        <div v-if="!picked" class="p-4 overflow-y-auto space-y-3">
          <div v-if="readable.length > 1" class="flex gap-1.5 flex-wrap" role="radiogroup" aria-label="Language of the book">
            <button
              v-for="l in readable"
              :key="l.code"
              type="button"
              role="radio"
              :aria-checked="code === l.code"
              class="inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors"
              :class="code === l.code ? 'text-white' : 'border-line bg-paper text-ink hover:border-stone-400'"
              :style="code === l.code ? { backgroundColor: l.color, borderColor: l.color } : null"
              @click="code = l.code"
            >
              <span v-if="code !== l.code" class="w-1.5 h-1.5" :style="{ backgroundColor: l.color }" aria-hidden="true"></span>
              {{ l.name }}
            </button>
          </div>
          <p v-if="!code" class="text-sm text-official">
            Books can be tracked for the languages in Garten's reading list; this one isn't on it yet.
          </p>
          <template v-else>
            <div class="flex gap-2">
              <input
                ref="queryEl"
                v-model="query"
                type="search"
                class="gp-input flex-1"
                :placeholder="`Title or author, in ${languageName}`"
                aria-label="Search for a book by title or author"
                @keydown.enter.prevent="searchNow"
              />
            </div>

            <p v-if="loading" class="text-sm text-muted">Looking…</p>
            <p v-else-if="error" class="text-sm text-muted">Search isn't answering right now. You can still add it by hand below.</p>
            <p v-else-if="searched && !results.length" class="text-sm text-muted">No {{ languageName }} editions found.</p>

            <ul v-if="results.length" class="divide-y divide-line border-y border-line">
              <li v-for="r in results" :key="r.externalId">
                <button
                  type="button"
                  class="w-full flex items-center gap-3 py-2.5 text-left hover:bg-stone-50 transition-colors disabled:opacity-50"
                  :disabled="alreadyReading(r)"
                  @click="pick(r)"
                >
                  <div class="w-9 flex-shrink-0 bg-stone-100 overflow-hidden flex items-center justify-center" style="height: 3.25rem">
                    <img v-if="r.coverUrl" :src="r.coverUrl" :alt="''" class="w-full h-full object-cover" loading="lazy" />
                    <BookOpen v-else :size="14" class="text-stone-400" />
                  </div>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-medium text-ink truncate">{{ r.title }}</span>
                    <span class="block text-xs text-muted truncate">
                      {{ [r.author, r.pageCount ? `${r.pageCount} pages` : null].filter(Boolean).join(' · ') }}
                    </span>
                  </span>
                  <span v-if="alreadyReading(r)" class="text-[11px] text-muted flex-shrink-0">Reading</span>
                </button>
              </li>
            </ul>

            <button
              v-if="query.trim().length >= 2 && !loading"
              type="button"
              class="text-xs font-semibold text-garden-700 hover:text-ink"
              @click="pickManual"
            >
              Can't find it? Add “{{ query.trim() }}” by hand
            </button>
          </template>
        </div>

        <!-- Step 2: pages -->
        <form v-else class="p-4 space-y-4" @submit.prevent="start">
          <div class="flex items-center gap-3">
            <div class="w-10 flex-shrink-0 bg-stone-100 overflow-hidden flex items-center justify-center" style="height: 3.75rem">
              <img v-if="picked.coverUrl" :src="picked.coverUrl" alt="" class="w-full h-full object-cover" />
              <BookOpen v-else :size="16" class="text-stone-400" />
            </div>
            <div class="min-w-0">
              <p class="text-sm font-medium text-ink truncate">{{ picked.title }}</p>
              <p v-if="picked.author" class="text-xs text-muted truncate">{{ picked.author }}</p>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <label class="block">
              <span class="gp-label">Pages in the book</span>
              <input v-model.number="totalPages" type="number" min="1" required class="gp-input w-full mt-1" />
            </label>
            <label class="block">
              <span class="gp-label">Page you're on</span>
              <input v-model.number="currentPage" type="number" min="0" :max="totalPages || undefined" class="gp-input w-full mt-1" />
            </label>
          </div>
          <p class="text-xs text-muted">
            Log reading sessions with this book to move it along. Words you add from it are counted per page.
          </p>

          <div class="flex items-center justify-between gap-3">
            <button type="button" class="text-xs text-muted hover:text-ink" @click="picked = null">Back</button>
            <button type="submit" class="gp-btn-primary px-4 py-2 text-sm" :disabled="!validPages || saving">
              Start reading
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// Start a book from the log flow: find the edition (Google Books + Open
// Library, filtered to the language), confirm its page count, done. This is
// the whole "library" now; there is no catalogue, queue or wishlist, because
// Goodreads already does that. A book exists here to be read and logged.
import { ref, computed, watch, nextTick } from 'vue'
import { X, BookOpen } from 'lucide-vue-next'
import { searchBooksMerged } from '../../lib/bookSearch.js'
import { nameForCode, codeForName } from '../../lib/bookLanguages.js'

import { useBooks } from '../../composables/useBooks.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  // The gardener's tracked languages (most recently studied first).
  languages: { type: Array, default: () => [] },
  // Preset ISO 639-1 code (from the log sheet's language). Null = pick.
  languageCode: { type: String, default: null },
})
const emit = defineEmits(['close', 'started'])

const { savedBooks, saveBook } = useBooks()

// Tracked languages that books can be saved in (the curated reading set).
const readable = computed(() =>
  props.languages
    .map((l) => ({ name: l.name, color: l.color, code: codeForName(l.name) }))
    .filter((l) => l.code)
)
const code = ref(null)
watch(code, () => { results.value = []; searched.value = false; if (query.value.trim()) searchNow() })

const languageName = computed(() => nameForCode(code.value))

const query = ref('')
const results = ref([])
const loading = ref(false)
const error = ref(false)
const searched = ref(false)
const picked = ref(null)
const totalPages = ref(null)
const currentPage = ref(0)
const saving = ref(false)
const queryEl = ref(null)

let timer = null
let token = 0

function reset() {
  query.value = ''
  results.value = []
  loading.value = false
  error.value = false
  searched.value = false
  picked.value = null
  totalPages.value = null
  currentPage.value = 0
  saving.value = false
}

watch(() => props.visible, async (v) => {
  if (!v) return
  reset()
  // The log sheet's language when it's readable, else the most recently
  // studied readable one (the chips let you switch).
  code.value = props.languageCode || readable.value[0]?.code || null
  await nextTick()
  queryEl.value?.focus()
})

watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(searchNow, 350)
})

async function searchNow() {
  clearTimeout(timer)
  const q = query.value.trim()
  const mine = ++token
  if (q.length < 2 || !code.value) {
    results.value = []
    searched.value = false
    loading.value = false
    return
  }
  loading.value = true
  error.value = false
  const res = await searchBooksMerged({ query: q, languageCode: code.value, pageSize: 10 })
  if (mine !== token) return
  loading.value = false
  searched.value = true
  error.value = !!res.error
  // Strict language: both sources only bias by language, so filter here too.
  results.value = (res.books || []).filter((b) => b.languageCode === code.value).slice(0, 10)
}

function alreadyReading(r) {
  return savedBooks.value.some((b) => b.externalId === r.externalId && b.record?.status === 'reading')
}

function pick(r) {
  picked.value = r
  totalPages.value = r.pageCount || null
  currentPage.value = 0
}

function pickManual() {
  pick({
    externalId: `manual:${crypto.randomUUID()}`,
    title: query.value.trim(),
    author: null,
    coverUrl: null,
    description: null,
    languageCode: code.value,
    pageCount: null,
  })
}

const validPages = computed(() => {
  const t = Number(totalPages.value)
  const c = Number(currentPage.value) || 0
  return Number.isFinite(t) && t >= 1 && c >= 0 && c < t
})

async function start() {
  if (!validPages.value || saving.value) return
  saving.value = true
  const today = new Date().toISOString().slice(0, 10)
  const book = await saveBook(
    { ...picked.value, languageCode: code.value },
    {
      status: 'reading',
      targetLanguage: code.value,
      totalPages: Math.round(Number(totalPages.value)),
      currentPage: Math.round(Number(currentPage.value) || 0),
      startedAt: today,
    }
  )
  saving.value = false
  if (book) emit('started', book)
}

function close() {
  emit('close')
}
</script>
