<template>
  <Teleport to="body">
    <Transition name="log-scrim">
      <div v-if="open" class="fixed inset-0 z-[70] bg-ink/45" @click="close" aria-hidden="true"></div>
    </Transition>
    <Transition name="log-sheet" @after-enter="focusFirst">
      <div
        v-if="open"
        ref="panel"
        class="log-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-sheet-title"
        tabindex="-1"
        @keydown.esc="close"
      >
        <div class="sm:hidden mx-auto mt-2 mb-1 h-1 w-10 rounded-full bg-ink/15" aria-hidden="true"></div>

        <!-- Header -->
        <div class="flex items-center justify-between px-5 pt-3 pb-2">
          <h2 id="log-sheet-title" class="font-display font-extrabold text-[22px] leading-none tracking-[-0.01em]" style="font-stretch: 112%">
            Log a session
          </h2>
          <button @click="close" class="sheet-icon-btn" aria-label="Close">
            <X :size="18" />
          </button>
        </div>

        <div class="overflow-y-auto overscroll-contain px-5 pb-4 flex-1">
          <!-- Quick log: one tap logs a pinned or recent session and closes -->
          <div v-if="quickLogs.length" class="mb-5">
            <p class="sheet-label">Quick log</p>
            <div class="flex gap-2 overflow-x-auto pb-1 -mx-5 px-5 sheet-noscroll">
              <div v-for="s in quickLogs" :key="`${s.languageId}-${s.type}-${durationOf(s)}`" class="again-chip">
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 py-2 pl-3"
                  :class="s.pinned ? 'pr-1' : 'pr-2.5'"
                  @click="quickLog(s)"
                  :aria-label="`Log ${nameFor(s.languageId)} ${s.type}, ${fmt(durationOf(s))}`"
                >
                  <span class="w-2 h-2 rounded-full shrink-0" :style="{ backgroundColor: colorFor(s.languageId) }"></span>
                  <span class="font-semibold text-ink" style="unicode-bidi: plaintext">{{ nameFor(s.languageId) }}</span>
                  <span class="text-muted capitalize">{{ s.type }} · {{ fmt(durationOf(s)) }}</span>
                  <RotateCcw v-if="!s.pinned" :size="12" class="text-muted shrink-0" />
                </button>
                <button
                  v-if="s.pinned"
                  type="button"
                  class="self-stretch inline-flex items-center pl-1.5 pr-3 text-ink hover:text-official"
                  title="Unpin"
                  :aria-label="`Unpin ${nameFor(s.languageId)} ${s.type}, ${fmt(durationOf(s))}`"
                  @click="unpin(s)"
                >
                  <Pin :size="12" fill="currentColor" />
                </button>
              </div>
            </div>
          </div>

          <!-- Language -->
          <p class="sheet-label">Language</p>
          <div class="flex flex-wrap gap-2 mb-5">
            <button
              v-for="lang in languages"
              :key="lang.id"
              class="lang-chip"
              :class="form.languageId === lang.id ? 'lang-chip--on' : ''"
              :style="form.languageId === lang.id ? { backgroundColor: lang.color, borderColor: lang.color } : {}"
              :aria-pressed="form.languageId === lang.id"
              @click="pickLanguage(lang)"
            >
              <span
                class="w-2.5 h-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: form.languageId === lang.id ? 'rgba(255,255,255,.85)' : lang.color }"
              ></span>
              <span style="unicode-bidi: plaintext">{{ nameFor(lang.id) }}</span>
            </button>
          </div>

          <!-- Activity -->
          <template v-if="selectedLanguage">
            <p class="sheet-label">Activity</p>
            <div v-if="types.length" class="grid grid-cols-4 gap-2 mb-5">
              <button
                v-for="type in types"
                :key="type"
                class="type-tile"
                :class="form.type === type ? 'type-tile--on' : ''"
                :style="form.type === type ? { color: selectedLanguage.color, borderColor: selectedLanguage.color } : {}"
                :aria-pressed="form.type === type"
                @click="pickType(type)"
              >
                <component :is="iconFor(type)" :size="20" />
                <span class="text-[11px] font-semibold capitalize text-ink truncate w-full">{{ type }}</span>
              </button>
            </div>
            <p v-else class="text-sm text-muted mb-5">This language has no activity types yet — add some in Manage languages.</p>
          </template>

          <!-- Book (reading only) -->
          <div v-if="form.type === 'reading' && selectedCode" class="mb-5">
            <p class="sheet-label">Book <span class="normal-case tracking-normal font-normal">(optional)</span></p>
            <div class="flex gap-2.5 overflow-x-auto pb-1 -mx-5 px-5 sheet-noscroll">
              <button
                v-for="b in readingBooks"
                :key="b.id"
                type="button"
                class="shrink-0 w-14"
                :title="b.title"
                :aria-pressed="form.bookId === b.id"
                @click="toggleBook(b)"
              >
                <div
                  class="w-14 h-20 rounded-md overflow-hidden bg-stone-100 border-2 transition-colors flex items-center justify-center"
                  :class="form.bookId === b.id ? 'border-ink' : 'border-transparent'"
                >
                  <img v-if="b.coverUrl" :src="b.coverUrl" :alt="b.title" class="w-full h-full object-cover" loading="lazy" />
                  <BookOpen v-else :size="18" class="text-stone-400" />
                </div>
                <p class="text-[11px] text-muted mt-1 truncate">{{ b.title }}</p>
              </button>
              <!-- Books start here, where reading is logged: no separate
                   library to keep in sync with Goodreads. -->
              <button
                type="button"
                class="shrink-0 w-14"
                title="Start a book"
                @click="emit('start-book', selectedCode)"
              >
                <div class="w-14 h-20 rounded-md border-2 border-dashed border-line flex items-center justify-center text-muted hover:text-ink hover:border-ink transition-colors">
                  <Plus :size="18" />
                </div>
                <p class="text-[11px] text-muted mt-1 truncate">Start a book</p>
              </button>
            </div>
            <label v-if="form.bookId" class="mt-2 flex items-center gap-2 text-xs text-muted">
              Pages read
              <input v-model.number="form.pagesRead" type="number" min="0" placeholder="optional" class="gp-input w-24 py-1.5 text-sm" />
            </label>
          </div>

          <!-- Time -->
          <p class="sheet-label">Time</p>
          <div class="flex items-center justify-between gap-3 mb-3">
            <button class="dial-btn" @click="nudge(-5)" :disabled="form.minutes <= 5" aria-label="5 minutes less">
              <Minus :size="18" />
            </button>
            <div class="text-center flex-1">
              <div
                :key="form.minutes"
                class="font-display font-extrabold text-[44px] leading-none tabular-nums tick-in"
                style="font-stretch: 112%"
                aria-live="polite"
              >
                {{ fmt(form.minutes) }}
              </div>
            </div>
            <button class="dial-btn" @click="nudge(5)" :disabled="form.minutes >= 720" aria-label="5 minutes more">
              <Plus :size="18" />
            </button>
          </div>
          <div class="flex gap-1.5 mb-5 overflow-x-auto sheet-noscroll -mx-5 px-5">
            <button
              v-for="p in PRESETS"
              :key="p"
              class="preset-chip"
              :class="form.minutes === p ? 'preset-chip--on' : ''"
              @click="form.minutes = p"
            >
              {{ fmt(p) }}
            </button>
          </div>

          <!-- Pin the language, activity and time picked above -->
          <div v-if="form.languageId && form.type" class="-mt-2 mb-5">
            <button
              v-if="currentPin"
              type="button"
              class="pin-toggle"
              @click="unpin(currentPin)"
            >
              <PinOff :size="14" /> Unpin this quick log
            </button>
            <button v-else-if="visiblePins.length < MAX_PINS" type="button" class="pin-toggle" @click="pin(currentLog)">
              <Pin :size="14" /> Pin as quick log
            </button>
            <p v-else class="text-xs text-muted">{{ MAX_PINS }} quick logs pinned. Unpin one to add another.</p>
          </div>

          <!-- When -->
          <p class="sheet-label">When</p>
          <div class="seg mb-4">
            <button :class="whenKey === 'today' ? 'seg--on' : ''" @click="form.date = today()">Today</button>
            <button :class="whenKey === 'yesterday' ? 'seg--on' : ''" @click="form.date = yesterday()">Yesterday</button>
            <label class="relative" :class="whenKey === 'other' ? 'seg--on' : ''">
              <CalendarDays :size="14" />
              <span>{{ whenKey === 'other' ? shortDate(form.date) : 'Earlier' }}</span>
              <input
                type="date"
                :max="today()"
                :value="form.date"
                class="absolute inset-0 opacity-0 cursor-pointer"
                aria-label="Pick a date"
                @input="form.date = $event.target.value || today()"
              />
            </label>
          </div>

          <!-- Note -->
          <button v-if="!noteOpen" class="text-sm text-muted hover:text-ink inline-flex items-center gap-1.5" @click="noteOpen = true">
            <PenLine :size="14" /> Add a note
          </button>
          <textarea
            v-else
            v-model="form.notes"
            rows="2"
            placeholder="What did you study?"
            class="gp-input resize-none rounded-[10px]"
          ></textarea>
        </div>

        <!-- Submit -->
        <div class="px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-line bg-paper">
          <button class="plant-btn" :disabled="!canSubmit" @click="submit">
            <Sprout :size="18" />
            <span class="truncate">{{ submitLabel }}</span>
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
// The log flow, as a floating sheet opened from the Log button. One screen
// instead of a stepper: language and activity are pre-filled from your last
// session, time is a dial with presets, and quick-log chips (pinned, then
// recent) log a session in one tap. Emits the same `add-entry` / `quick-add` payloads LogForm did,
// so App.vue's add path (milestones, seeds, book progress, undo) is unchanged.
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import {
  X, RotateCcw, Minus, Plus, Sprout, CalendarDays, PenLine, BookOpen,
  Layers, BookMarked, Headphones, MessageCircle, Volume2, Pin, PinOff,
} from 'lucide-vue-next'
import { useLanguageLookup } from '../composables/useLanguageLookup.js'
import { suggestQuickLogs, mergeQuickLogs, isSameLog, MAX_PINS } from '../lib/quickLogs.js'
import { usePinnedLogs } from '../composables/usePinnedLogs.js'
import { codeForName } from '../lib/bookLanguages.js'
import { bookLanguageCode } from '../lib/bookStats.js'
import { localDateStr } from '../lib/date.js'

const props = defineProps({
  open: { type: Boolean, default: false },
  languages: { type: Array, required: true },
  entries: { type: Array, default: () => [] },
  savedBooks: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'add-entry', 'quick-add', 'start-book'])

const { nameFor, colorFor, languageFor } = useLanguageLookup(() => props.languages)

const PRESETS = [15, 30, 45, 60, 90, 120]
const ICONS = {
  reading: BookOpen,
  grammar: Layers,
  vocabulary: BookMarked,
  listening: Headphones,
  speaking: MessageCircle,
  writing: PenLine,
  pronunciation: Volume2,
}
const iconFor = (t) => ICONS[t] || Sprout

const today = () => localDateStr(new Date())
const yesterday = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return localDateStr(d)
}

const blank = () => ({ languageId: '', type: '', minutes: 30, date: today(), notes: '', bookId: null, pagesRead: null })
const form = ref(blank())
const noteOpen = ref(false)
const panel = ref(null)

const selectedLanguage = computed(() => languageFor(form.value.languageId))
const types = computed(() => selectedLanguage.value?.types || [])

// Most recent session for a language (or overall), to pre-fill the form.
function lastEntry(languageId = null) {
  let best = null
  for (const e of props.entries) {
    if (languageId && e.languageId !== languageId) continue
    if (!best || e.date > best.date || (e.date === best.date && String(e.id) > String(best.id))) best = e
  }
  return best
}

function prefill() {
  const f = blank()
  const tracked = new Set(props.languages.map((l) => l.id))
  const last = lastEntry()
  const lang = (last && tracked.has(last.languageId) ? languageFor(last.languageId) : null) || props.languages[0]
  if (lang) {
    f.languageId = lang.id
    const lastForLang = lastEntry(lang.id)
    f.type = lastForLang && lang.types?.includes(lastForLang.type) ? lastForLang.type : (lang.types?.[0] || '')
    const lastMins = lastForLang ? (lastForLang.hours || 0) * 60 + (lastForLang.minutes || 0) : 0
    f.minutes = lastMins >= 5 ? Math.min(720, Math.round(lastMins / 5) * 5) : 30
  }
  form.value = f
  noteOpen.value = false
}

watch(() => props.open, (v) => {
  if (v) prefill()
  document.documentElement.style.overflow = v ? 'hidden' : ''
})
onBeforeUnmount(() => { document.documentElement.style.overflow = '' })

function focusFirst() {
  nextTick(() => panel.value?.focus())
}

function pickLanguage(lang) {
  if (form.value.languageId === lang.id) return
  form.value.languageId = lang.id
  const lastForLang = lastEntry(lang.id)
  form.value.type = lastForLang && lang.types?.includes(lastForLang.type) ? lastForLang.type : (lang.types?.[0] || '')
  form.value.bookId = null
  form.value.pagesRead = null
}

function pickType(type) {
  form.value.type = type
  if (type !== 'reading') {
    form.value.bookId = null
    form.value.pagesRead = null
  }
}

function nudge(d) {
  form.value.minutes = Math.min(720, Math.max(5, Math.round((form.value.minutes + d) / 5) * 5))
}

// The selected language as a book-language code (null when books can't be
// tracked for it, which hides the Book row).
const selectedCode = computed(() =>
  selectedLanguage.value ? codeForName(selectedLanguage.value.name) : null
)

const readingBooks = computed(() => {
  if (!selectedCode.value) return []
  return props.savedBooks.filter(
    (b) => bookLanguageCode(b) === selectedCode.value && b.record?.status === 'reading'
  )
})

// A book started from this sheet (via Start a book) is picked for the
// session straight away.
watch(() => readingBooks.value.map((b) => b.id), (ids, prev = []) => {
  const added = ids.find((id) => !prev.includes(id))
  if (added && !form.value.bookId && form.value.type === 'reading') form.value.bookId = added
})

function toggleBook(book) {
  form.value.bookId = form.value.bookId === book.id ? null : book.id
  if (!form.value.bookId) form.value.pagesRead = null
}

const whenKey = computed(() =>
  form.value.date === today() ? 'today' : form.value.date === yesterday() ? 'yesterday' : 'other'
)
function shortDate(str) {
  return new Date(str + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function fmt(mins) {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

const { pins, pin, unpin } = usePinnedLogs()
const durationOf = (c) => (c.hours || 0) * 60 + (c.minutes || 0)

// Only offer logs that still match a tracked language and one of its activities.
const isLoggable = (c) => !!languageFor(c.languageId)?.types?.includes(c.type) && durationOf(c) > 0

const visiblePins = computed(() => pins.value.filter(isLoggable))
const quickLogs = computed(() => mergeQuickLogs(visiblePins.value, suggestQuickLogs(props.entries).filter(isLoggable)))

const currentLog = computed(() => ({
  languageId: form.value.languageId,
  type: form.value.type,
  hours: Math.floor(form.value.minutes / 60),
  minutes: form.value.minutes % 60,
}))
const currentPin = computed(() => visiblePins.value.find((p) => isSameLog(p, currentLog.value)))

const canSubmit = computed(() => !!(form.value.languageId && form.value.type && form.value.minutes > 0 && form.value.date))
const submitLabel = computed(() => {
  if (!form.value.languageId) return 'Pick a language'
  if (!form.value.type) return 'Pick an activity'
  return `Plant ${fmt(form.value.minutes)} of ${nameFor(form.value.languageId)}`
})

function close() {
  emit('close')
}

function submit() {
  if (!canSubmit.value) return
  const f = form.value
  emit('add-entry', {
    languageId: f.languageId,
    type: f.type,
    hours: Math.floor(f.minutes / 60),
    minutes: f.minutes % 60,
    date: f.date,
    notes: f.notes,
    bookId: f.bookId,
    pagesRead: f.pagesRead,
  })
  close()
}

function quickLog(combo) {
  emit('quick-add', {
    languageId: combo.languageId,
    type: combo.type,
    hours: combo.hours,
    minutes: combo.minutes,
    date: today(),
    notes: '',
  })
  close()
}
</script>

<style scoped>
.log-sheet {
  @apply fixed z-[71] inset-x-0 bottom-0 flex flex-col bg-paper text-ink outline-none;
  max-height: 92dvh;
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -12px 40px rgba(17, 36, 26, 0.22);
}
@media (min-width: 640px) {
  .log-sheet {
    inset: auto;
    left: 50%;
    top: 50%;
    width: 30rem;
    max-height: 86vh;
    border-radius: 18px;
    transform: translate(-50%, -50%);
    box-shadow: 0 24px 60px rgba(17, 36, 26, 0.3);
  }
}
.sheet-label {
  @apply text-[11px] font-semibold uppercase text-muted mb-2;
  letter-spacing: 0.08em;
}
.sheet-icon-btn {
  @apply inline-flex items-center justify-center w-9 h-9 rounded-full text-muted hover:text-ink hover:bg-ink/5 transition-colors;
}
.sheet-noscroll {
  scrollbar-width: none;
}
.sheet-noscroll::-webkit-scrollbar {
  display: none;
}
.again-chip {
  @apply shrink-0 inline-flex items-center rounded-full border border-line bg-white/70 text-[13px]
    transition-colors hover:border-ink;
}
.pin-toggle {
  @apply text-sm text-muted hover:text-ink inline-flex items-center gap-1.5;
}
.lang-chip {
  @apply inline-flex items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 text-sm font-semibold text-ink
    transition-colors hover:border-stone-400;
}
.lang-chip--on {
  @apply text-white;
}
.type-tile {
  @apply flex flex-col items-center justify-center gap-1.5 rounded-[12px] border border-line bg-white/70 px-1 py-3 text-muted
    transition-colors hover:border-stone-400;
}
.type-tile--on {
  @apply bg-white border-2;
  padding: calc(0.75rem - 1px) calc(0.25rem - 1px);
}
.dial-btn {
  @apply inline-flex items-center justify-center w-12 h-12 rounded-full border border-line bg-white/70 text-ink
    transition-colors hover:border-ink active:scale-95 disabled:opacity-40 disabled:pointer-events-none;
}
.preset-chip {
  @apply shrink-0 rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold tabular-nums text-muted
    transition-colors hover:border-ink hover:text-ink;
}
.preset-chip--on {
  @apply border-ink bg-ink text-paper hover:text-paper;
}
.seg {
  @apply grid grid-cols-3 gap-1 rounded-[12px] bg-ink/5 p-1;
}
.seg > * {
  @apply inline-flex items-center justify-center gap-1.5 rounded-[9px] py-2 text-sm font-semibold text-muted transition-colors;
}
.seg > .seg--on {
  @apply bg-white text-ink;
  box-shadow: 0 1px 3px rgba(17, 36, 26, 0.12);
}
.plant-btn {
  @apply w-full inline-flex items-center justify-center gap-2 rounded-[14px] bg-cover text-gold-soft font-display font-extrabold
    py-4 text-base transition-colors hover:bg-garden-800 active:bg-garden-900
    disabled:bg-stone-300 disabled:text-stone-500;
  font-stretch: 112%;
  letter-spacing: 0.01em;
}
.tick-in {
  animation: tick-in 160ms cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes tick-in {
  from { opacity: 0.4; transform: translateY(3px); }
  to { opacity: 1; transform: none; }
}

/* Sheet: slide up on phones, rise-and-fade dialog from sm up. */
.log-sheet-enter-active {
  transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out;
}
.log-sheet-leave-active {
  transition: transform 200ms cubic-bezier(0.4, 0, 1, 1), opacity 160ms ease-in;
}
.log-sheet-enter-from,
.log-sheet-leave-to {
  transform: translateY(100%);
}
@media (min-width: 640px) {
  .log-sheet-enter-from,
  .log-sheet-leave-to {
    opacity: 0;
    transform: translate(-50%, calc(-50% + 16px)) scale(0.98);
  }
}
.log-scrim-enter-active,
.log-scrim-leave-active {
  transition: opacity 200ms ease;
}
.log-scrim-enter-from,
.log-scrim-leave-to {
  opacity: 0;
}
</style>
