<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 overflow-y-auto">
      <div class="fixed inset-0 bg-ink/40 animate-fade-up" @click="closeSession"></div>
      <div class="relative min-h-full flex items-start sm:items-center justify-center p-4 sm:py-12" @click.self="closeSession">
        <div class="relative gp-card w-full max-w-md p-5 sm:p-6 animate-grow-in" role="dialog" aria-modal="true" aria-labelledby="review-title">
          <!-- Header: progress + close -->
          <div class="flex items-center justify-between pb-3 border-b border-line">
            <h2 id="review-title" class="gp-title text-base text-stone-900 inline-flex items-center gap-2">
              <Droplets :size="16" class="text-garden-600" />
              Review
            </h2>
            <div class="flex items-center gap-3">
              <span v-if="current" class="text-xs text-stone-400 tabular-nums">{{ completed + 1 }} of {{ total }}</span>
              <button
                @click="closeSession"
                class="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                aria-label="Close"
              >
                <X :size="16" />
              </button>
            </div>
          </div>

          <!-- Round progress: one hairline segment per card in this round. -->
          <div v-if="current" class="flex gap-0.5 mt-3" aria-hidden="true">
            <span
              v-for="i in total"
              :key="i"
              class="h-1 flex-1"
              :class="i <= completed ? 'bg-garden-600' : 'bg-stone-200'"
            ></span>
          </div>

          <!-- Active card -->
          <div v-if="current" class="mt-2 py-8 px-2 text-center space-y-5">
            <div class="flex items-center justify-center gap-2">
              <span class="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-lg">
                <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: languageColor(current) || '#a8a29e' }"></span>
                {{ languageName(current) }}
              </span>
            </div>

            <div class="flex items-center justify-center gap-1.5 px-2">
              <p class="font-display text-2xl font-bold text-stone-900 leading-snug">{{ current.term }}</p>
              <button
                v-if="canSpeak(current)"
                type="button"
                @click="speak(current)"
                class="p-1.5 rounded-lg text-stone-400 hover:text-garden-700 hover:bg-garden-50 transition-colors"
                title="Hear it"
                aria-label="Hear pronunciation"
              >
                <Volume2 :size="18" />
              </button>
            </div>

            <!-- Recall first, then reveal. -->
            <div v-if="!revealed" class="space-y-2">
              <p class="text-xs text-stone-400">Do you remember what it means?</p>
              <button @click="reveal" class="gp-btn-primary px-6 py-2.5 text-sm">Show meaning</button>
              <p class="hidden sm:block text-[11px] text-stone-400">or press Space</p>
            </div>
            <template v-else>
              <div class="space-y-1 animate-fade-up">
                <span
                  v-if="current.gender"
                  class="inline-block text-[11px] font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded-lg"
                >
                  {{ GENDER_LABELS[current.gender] || current.gender }}
                </span>
                <p v-if="current.meaning" class="text-lg text-stone-700">{{ current.meaning }}</p>
                <p v-else class="text-sm italic text-stone-400">No meaning yet. Add one in Words to review this properly.</p>
                <p v-if="current.note" class="text-xs text-stone-400 italic px-4">{{ current.note }}</p>
              </div>

              <div>
                <p class="text-xs text-stone-400 mb-2">How well did you know it?</p>
                <div class="grid grid-cols-3 gap-2">
                  <button
                    @click="grade('again')"
                    class="px-3 py-2.5 rounded-xl text-sm font-medium border border-line bg-white text-stone-600 hover:border-amber-300 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                  >
                    Again
                    <span class="block text-[10px] font-normal text-stone-400">later today</span>
                  </button>
                  <button
                    @click="grade('good')"
                    class="px-3 py-2.5 rounded-xl text-sm font-medium border border-line bg-white text-stone-600 hover:border-garden-300 hover:text-garden-700 hover:bg-garden-50 transition-colors"
                  >
                    Good
                    <span class="block text-[10px] font-normal text-stone-400">{{ intervalLabel(current, 'good') }}</span>
                  </button>
                  <button
                    @click="grade('easy')"
                    class="px-3 py-2.5 rounded-xl text-sm font-medium border border-garden-200 bg-garden-50 text-garden-700 hover:bg-garden-100 transition-colors"
                  >
                    Easy
                    <span class="block text-[10px] font-normal text-garden-600/70">{{ intervalLabel(current, 'easy') }}</span>
                  </button>
                </div>
                <p class="hidden sm:block text-[11px] text-stone-400 mt-2">Keys 1 · 2 · 3</p>
              </div>
            </template>
          </div>

          <!-- Opened with nothing to review. -->
          <div v-else-if="!reviewedCount" class="py-10 text-center text-stone-500 text-sm space-y-4">
            <p>Nothing to review right now. You're all caught up.</p>
            <button @click="closeSession" class="gp-btn-ghost px-4 py-2 text-sm">Close</button>
          </div>

          <!-- End-of-round summary -->
          <div v-else class="py-8 text-center space-y-4">
            <Sprout :size="28" class="mx-auto text-garden-600" />
            <p class="font-display text-xl font-bold text-stone-900">
              {{ remainingIds.length ? 'Round done.' : 'All caught up.' }}
            </p>
            <p class="text-sm text-stone-500">{{ summaryLine }}</p>
            <p v-if="studiedLine" class="text-xs text-stone-500">{{ studiedLine }}</p>
            <p v-if="beeLine" class="text-xs text-garden-700">{{ beeLine }}</p>
            <div class="flex flex-col sm:flex-row items-center gap-2 justify-center pt-1">
              <button
                v-if="remainingIds.length"
                @click="startRound"
                class="gp-btn-primary px-5 py-2 text-sm inline-flex items-center gap-1.5"
              >
                <Droplets :size="14" />
                Keep going · {{ remainingIds.length }} left
              </button>
              <button
                @click="closeSession"
                :class="remainingIds.length ? 'gp-btn-ghost px-4 py-2 text-sm' : 'gp-btn-primary px-6 py-2 text-sm'"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { X, Droplets, Sprout, Volume2 } from 'lucide-vue-next'
import { useVocab } from '../../composables/useVocab.js'
import { dueWords, reviewWord, SRS_INTERVALS, vocabGrowthStage } from '../../lib/srs.js'
import { activeMinutesByLanguage, ROUND_SIZE } from '../../lib/reviewTime.js'
import { codeForName } from '../../lib/bookLanguages.js'
import { GENDER_LABELS } from '../../lib/grammaticalGender.js'
import { skyBand, seasonFor } from '../../lib/gardenScene.js'

const props = defineProps({
  languages: { type: Array, default: () => [] },
  // Limit the review to these word ids (e.g. the Words tab's language/tag
  // filter). Empty = everything that's due.
  scopeIds: { type: Array, default: () => [] },
})

const emit = defineEmits(['close'])

const vocab = useVocab()

const scoped = computed(() => Array.isArray(props.scopeIds) && props.scopeIds.length > 0)

// Words still due in scope that haven't been passed this visit, most overdue
// first. Computed live from the store, so it updates after every grade.
// "Again" words stay due today, so a word only counts as done once it gets a
// Good or Easy (tracked in `passedIds`).
const passedIds = new Set()
const scopeSet = computed(() => new Set(props.scopeIds || []))
const remainingIds = computed(() =>
  dueWords(vocab.words.value)
    .filter((w) => (!scoped.value || scopeSet.value.has(w.id)) && !passedIds.has(w.id))
    .map((w) => w.id)
)

// The active round. `queue` holds word ids. "Again" moves a word to the back
// so it comes round again until it gets a Good.
const queue = ref([])
const total = ref(0)
const completed = ref(0)
const revealed = ref(false)

// Visit-wide tallies (across chained rounds) for the summary and close payload.
const reviewedCount = ref(0) // cards passed with Good/Easy
const againCount = ref(0)
const gradeEvents = ref([]) // { languageId, at } for every grade, incl. Again
let startedAt = null
// Words whose growth glyph (seed/sprout/bloom/flourish) changed this visit,
// so the Words list can flash them when the modal closes.
const advancedWordIds = new Set()

function startRound() {
  const ids = remainingIds.value.slice(0, ROUND_SIZE)
  queue.value = ids
  total.value = ids.length
  completed.value = 0
  revealed.value = false
  if (startedAt === null && ids.length) startedAt = Date.now()
}

onMounted(startRound)

const current = computed(() => {
  const id = queue.value[0]
  if (!id) return null
  return vocab.words.value.find((w) => w.id === id) || null
})

const langById = computed(() => new Map(props.languages.map((l) => [l.id, l])))
function languageName(word) {
  return langById.value.get(word.languageId)?.name || word.languageId
}
function languageColor(word) {
  return langById.value.get(word.languageId)?.color || null
}
function codeFor(word) {
  const lang = langById.value.get(word.languageId)
  return lang ? codeForName(lang.name) : null
}

// Browser-native TTS. The icon only appears when a real voice exists for the
// language. A fallback voice in the wrong accent teaches bad pronunciation.
const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window
const availableVoices = ref([])
function loadVoices() {
  if (!speechSupported) return
  availableVoices.value = window.speechSynthesis.getVoices()
}
function hasVoiceFor(code) {
  if (!code) return false
  return availableVoices.value.some((v) => v.lang?.toLowerCase().startsWith(code.toLowerCase()))
}
function canSpeak(word) {
  return !!word && speechSupported && hasVoiceFor(codeFor(word))
}
function speak(word) {
  if (!canSpeak(word)) return
  const utterance = new SpeechSynthesisUtterance(word.term)
  utterance.lang = codeFor(word)
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

// Keyboard: Space/Enter reveals, 1/2/3 grade, Escape closes.
function onKeydown(e) {
  if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return
  if (e.key === 'Escape') {
    e.preventDefault()
    closeSession()
    return
  }
  if (!current.value) return
  if (!revealed.value && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault()
    reveal()
  } else if (revealed.value && ['1', '2', '3'].includes(e.key)) {
    e.preventDefault()
    grade({ 1: 'again', 2: 'good', 3: 'easy' }[e.key])
  }
}

onMounted(() => {
  loadVoices()
  if (speechSupported) window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
  window.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  if (speechSupported) window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
  window.removeEventListener('keydown', onKeydown)
})

function reveal() {
  revealed.value = true
}

// "in 3d": where this grade would send the word, so the buttons teach the schedule.
function intervalLabel(word, gradeKey) {
  const days = SRS_INTERVALS[reviewWord(word, gradeKey).stage]
  if (days === 0) return 'later today'
  if (days === 1) return 'tomorrow'
  return `in ${days} days`
}

async function grade(g) {
  const word = current.value
  if (!word) return
  revealed.value = false
  gradeEvents.value.push({ languageId: word.languageId, at: Date.now() })
  const beforeStage = vocabGrowthStage(word)
  const afterStage = vocabGrowthStage({ ...word, ...reviewWord(word, g) })
  if (afterStage !== beforeStage) advancedWordIds.add(word.id)
  if (g === 'again') {
    queue.value = [...queue.value.slice(1), word.id]
    againCount.value += 1
  } else {
    queue.value = queue.value.slice(1)
    completed.value += 1
    reviewedCount.value += 1
    passedIds.add(word.id)
  }
  await vocab.gradeWord(word.id, g)
}

// Study time this visit, per language, as it will be logged on close.
const studied = computed(() => activeMinutesByLanguage(gradeEvents.value, startedAt))

const summaryLine = computed(() => {
  const n = reviewedCount.value
  const words = n === 1 ? 'word' : 'words'
  if (againCount.value > 0) {
    return `${n} ${words} reviewed. ${againCount.value} needed a second look, which is how they stick.`
  }
  return `${n} ${words} reviewed. Every one moved closer to bloom.`
})

const studiedLine = computed(() => {
  if (!studied.value.length) return ''
  const total = studied.value.reduce((sum, r) => sum + r.minutes, 0)
  const names = studied.value.map((r) => langById.value.get(r.languageId)?.name || r.languageId)
  const to = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  return `${total} min of vocabulary will be logged to ${to}.`
})

// Reviewing brings a bee to that language's plot on My Garden (see
// gardenVisitors in plotScene.js). Bees stay in at night and in winter.
const beeLine = computed(() => {
  if (!reviewedCount.value) return ''
  const now = new Date()
  if (skyBand(now.getHours()).band === 'night' || seasonFor(now.getMonth()).name === 'winter') return ''
  const ids = [...new Set(gradeEvents.value.map((e) => e.languageId))]
  const names = ids.map((id) => langById.value.get(id)?.name || id)
  if (!names.length) return ''
  if (names.length === 1) return `A bee is visiting your ${names[0]} plot.`
  return `Bees are visiting your ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} plots.`
})

// Every close path (backdrop, X, Escape, Done) comes through here so the
// parent can log the study time and flash the words that grew.
let closed = false
function closeSession() {
  if (closed) return
  closed = true
  emit('close', { advancedIds: [...advancedWordIds], studied: studied.value })
}
</script>
