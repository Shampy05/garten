<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center px-0 sm:px-4">
      <div class="absolute inset-0 bg-ink/40" @click="close"></div>
      <div class="relative bg-paper rounded-t-2xl sm:rounded-2xl shadow-xl border border-ink w-full max-w-md z-10 max-h-[88vh] flex flex-col">
        <div class="flex items-center justify-between p-4 border-b border-stone-100">
          <h3 class="gp-title">{{ isSelf ? 'Your garden' : 'Gardener profile' }}</h3>
          <button @click="close" class="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors" aria-label="Close">
            <X :size="18" />
          </button>
        </div>

        <div class="p-5 overflow-y-auto">
          <!-- Identity -->
          <div class="flex items-center gap-3">
            <BloomAvatar :seed="seed" :hours="avatarHours" :variant="avatarVariant" :size="60" :name="displayName" />
            <div class="min-w-0">
              <h4 class="text-xl font-display font-bold text-stone-900 truncate">{{ displayName }}</h4>
              <p v-if="username" class="text-sm text-stone-500">@{{ username }}</p>
              <p v-else-if="isSelf" class="text-sm text-stone-400">No handle yet</p>
              <div v-if="streak > 0" class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-orange-500">
                <Flame :size="12" /> {{ streak }} day streak
              </div>
              <p v-if="isSelf && plantedLabel" class="mt-0.5 text-xs text-stone-400">{{ plantedLabel }}</p>
            </div>
          </div>

          <!-- Friend's garden name: read-only personalisation the friend has set
               on their profile. Rendered as a quiet line so the modal still
               feels like their garden at a glance. -->
          <p v-if="!isSelf && friendGardenName" class="mt-2 text-sm font-display text-stone-700">
            {{ friendGardenName }}
          </p>

          <!-- Their garden: a read-only look at the friend's pixel plots. The
               one thing on the Friends tab you can't see anywhere else. -->
          <FriendGarden v-if="!isSelf && friend" :friend-id="friend.friend_id" :streak="streak" class="mt-4" />

          <!-- Garden name (self with profile). The same pencil-to-edit pattern as
               the bio, so the personalisation surfaces have a consistent feel. -->
          <div v-if="isSelf && self.profile" class="mt-3">
            <div v-if="!gardenNameEditing" class="flex items-start gap-2">
              <p class="text-sm text-stone-600 flex-1" :class="{ 'text-stone-400 italic': !gardenName }">
                <span v-if="gardenName" class="font-display text-base text-stone-800">{{ gardenName }}</span>
                <span v-else>Name your garden</span>
              </p>
              <button @click="startGardenNameEdit" class="flex-shrink-0 text-stone-400 hover:text-garden-600 p-1 rounded-lg hover:bg-stone-50 transition-colors" aria-label="Edit garden name">
                <Pencil :size="14" />
              </button>
            </div>
            <div v-else>
              <input
                v-model="gardenNameDraft"
                type="text"
                maxlength="32"
                placeholder="e.g. Cam's Plot of Peace"
                class="gp-input text-sm w-full"
              />
              <div class="flex items-center justify-between mt-1.5">
                <span class="text-[10px] text-stone-400 tabular-nums">{{ gardenNameDraft.length }}/32</span>
                <div class="flex items-center gap-2">
                  <button @click="gardenNameEditing = false" class="text-xs text-stone-400 hover:text-stone-600">Cancel</button>
                  <button @click="saveGardenName" class="text-xs font-semibold text-garden-600 hover:text-garden-700 inline-flex items-center gap-1">
                    <Check :size="13" /> Save
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Bio -->
          <div class="mt-4">
            <!-- Self, with a profile: editable -->
            <template v-if="isSelf && self.profile">
              <div v-if="!bioEditing" class="flex items-start gap-2">
                <p class="text-sm text-stone-600 flex-1 whitespace-pre-line" :class="{ 'text-stone-400 italic': !bioText }">
                  {{ bioText || 'Add a line about what you\'re growing.' }}
                </p>
                <button @click="startBioEdit" class="flex-shrink-0 text-stone-400 hover:text-garden-600 p-1 rounded-lg hover:bg-stone-50 transition-colors" aria-label="Edit bio">
                  <Pencil :size="14" />
                </button>
              </div>
              <div v-else>
                <textarea
                  v-model="bioDraft"
                  rows="2"
                  maxlength="160"
                  placeholder="What are you growing, and why?"
                  class="gp-input text-sm resize-none w-full"
                ></textarea>
                <div class="flex items-center justify-between mt-1.5">
                  <span class="text-[10px] text-stone-400 tabular-nums">{{ bioDraft.length }}/160</span>
                  <div class="flex items-center gap-2">
                    <button @click="bioEditing = false" class="text-xs text-stone-400 hover:text-stone-600">Cancel</button>
                    <button @click="saveBio" class="text-xs font-semibold text-garden-600 hover:text-garden-700 inline-flex items-center gap-1">
                      <Check :size="13" /> Save
                    </button>
                  </div>
                </div>
              </div>
            </template>
            <!-- Self, no profile yet: gentle nudge -->
            <div v-else-if="isSelf" class="rounded-xl bg-garden-50/60 border border-garden-100 p-3">
              <p class="text-xs text-stone-600">Choose a handle to add a bio, personalise your bloom, and be found by friends.</p>
              <button @click="emit('go-to-friends')" class="mt-1.5 text-xs font-semibold text-garden-700 hover:text-garden-800">
                Set up your handle →
              </button>
            </div>
            <!-- Friend: read-only, only when present -->
            <p v-else-if="bioText" class="text-sm text-stone-600 whitespace-pre-line">{{ bioText }}</p>
          </div>

          <!-- Bloom picker (self with profile). flex-wrap so the row folds
               onto a second line if more blooms are added later, rather
               than overflowing the modal on narrow screens. -->
          <div v-if="isSelf && self.profile" class="mt-4">
            <h5 class="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Your bloom</h5>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="(b, i) in blooms"
                :key="b.name"
                @click="pickVariant(i)"
                class="w-7 h-7 rounded-full transition-transform hover:scale-110 flex items-center justify-center"
                :class="avatarVariant === i ? 'ring-2 ring-offset-1 ring-stone-400' : ''"
                :style="{ backgroundColor: b.petal }"
                :title="`${b.name} bloom`"
                :aria-label="`${b.name} bloom`"
              >
                <span class="w-2.5 h-2.5 rounded-full" :style="{ backgroundColor: b.center }"></span>
              </button>
            </div>
            <p v-if="avatarVariant == null" class="text-[10px] text-stone-400 mt-1.5">
              Showing your default bloom (hashed from your id). Pick a colour above to personalise.
            </p>
            <p v-else class="text-[10px] text-stone-400 mt-1.5">
              Tap the swatch again to go back to the default.
            </p>
          </div>

          <!-- Stats (friend). Your own numbers live on My Garden and in the
               Insights / Horizon tabs, so the self view doesn't repeat them. -->
          <div v-if="!isSelf" class="grid grid-cols-3 gap-3 mt-5">
            <div v-for="tile in statTiles" :key="tile.label" class="bg-stone-50 rounded-xl p-3 text-center">
              <div class="text-lg font-display font-bold text-stone-800 truncate px-1" :style="tile.color ? { color: tile.color } : {}">
                {{ tile.value }}
              </div>
              <div class="text-[10px] text-stone-400 uppercase tracking-wide">{{ tile.label }}</div>
            </div>
          </div>

          <!-- Pressed blooms: a permanent keepsake row for every language that
               has ever bloomed, independent of the one-time first-bloom toast. -->
          <div v-if="isSelf && flowers.length" class="mt-5">
            <h5 class="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Pressed blooms</h5>
            <div class="flex flex-wrap gap-3">
              <div
                v-for="f in flowers"
                :key="f.id"
                class="flex flex-col items-center gap-1"
                :title="`${f.name}${f.bloomedAt ? ' — ' + fmtBloomedAt(f.bloomedAt) : ''}`"
              >
                <PressedFlower :language-id="f.id" :color="f.color" :name="f.name" :size="30" />
                <span class="text-[9px] text-stone-400">{{ f.bloomedAt ? fmtBloomedAt(f.bloomedAt) : f.name }}</span>
              </div>
            </div>
          </div>

          <!-- Languages: friend active languages -->
          <div v-if="!isSelf" class="mt-5">
            <h5 class="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Their garden</h5>
            <div v-if="friendLanguages.length" class="flex flex-wrap gap-2">
              <span
                v-for="lang in friendLanguages"
                :key="lang.name"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-garden-50 border border-garden-100 text-xs font-medium text-garden-700"
              >
                <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: lang.color }"></span>
                {{ lang.name }}
              </span>
            </div>
            <p v-else class="text-sm text-stone-400 italic">No active languages in the last 14 days.</p>
          </div>

          <!-- Milestones (self) -->
          <div v-if="isSelf && milestones.length" class="mt-5">
            <h5 class="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Recent milestones</h5>
            <div class="flex flex-wrap gap-2">
              <span
                v-for="m in milestones"
                :key="m.key"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-100 text-xs font-medium text-amber-700"
              >
                <component :is="milestoneIcon(m.icon)" :size="12" />
                {{ m.label }}
              </span>
            </div>
          </div>

          <!-- Their nightstand (friend). Mirrors the self nightstand: a cover
               strip of books they're currently reading, with a language dot
               + thin progress bar. Reading books come from circle_books (a
               SECURITY DEFINER RPC that joins books + reading_records for
               accepted friends) so raw rows never cross the RLS boundary. -->
          <div v-if="!isSelf && friendBooks.length" class="mt-5">
            <h5 class="text-xs font-medium text-stone-400 uppercase tracking-wide mb-2">Their nightstand</h5>
            <div class="flex gap-2.5 overflow-x-auto -mx-1 px-1 pb-1">
              <div
                v-for="book in friendBooks"
                :key="book.bookId"
                class="flex-shrink-0 w-16"
                :title="`${book.title}${book.author ? ' — ' + book.author : ''} · page ${book.currentPage || 0} of ${book.totalPages || '?'}${book.status === 'read' ? ' · finished' : ''}`"
              >
                <div class="relative w-16 h-24 rounded-lg overflow-hidden bg-stone-200 ring-1 ring-line">
                  <img v-if="book.coverUrl" :src="book.coverUrl" :alt="book.title" class="w-full h-full object-cover" />
                  <BookOpen v-else :size="18" class="text-stone-400 absolute inset-0 m-auto" />
                  <span
                    class="absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-white"
                    :style="{ backgroundColor: friendBookColor() }"
                    :aria-label="book.languageCode ? `${nameForCode(book.languageCode)} language` : ''"
                  ></span>
                </div>
                <div v-if="bookPct(book) > 0" class="mt-1 h-1 bg-stone-200 overflow-hidden">
                  <div
                    class="h-full rounded-full transition-all duration-700"
                    :style="{ width: bookPct(book) + '%', backgroundColor: friendBookColor() }"
                  ></div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue'
import { X, Pencil, Check, Flame, Clock, BookOpen, Sprout } from 'lucide-vue-next'
import BloomAvatar from './BloomAvatar.vue'
import PressedFlower from './PressedFlower.vue'
import FriendGarden from './social/FriendGarden.vue'
import { useBooks } from '../composables/useBooks.js'
import { BLOOMS } from '../lib/avatar.js'
import { selfMilestones, plantedOnLabel, pressedFlowers } from '../lib/profileStats.js'
import { nameForCode } from '../lib/bookLanguages.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  mode: { type: String, default: 'self' }, // 'self' | 'friend'
  // Self inputs (null in friend mode). See App.vue's selfProfileInput.
  self: { type: Object, default: null },
  // Friend inputs (null in self mode). Base friend row + fetched bio/variant.
  friend: { type: Object, default: null },
})

const emit = defineEmits(['close', 'save-bio', 'save-garden-name', 'save-variant', 'go-to-friends'])

const isSelf = computed(() => props.mode === 'self')
const blooms = BLOOMS

// Friend mode reads circle breakdown + friends' books from the shared social state.
const social = inject('social', null)

// Books feed the self milestones (finished books). useBooks is a module
// singleton with its own cache, so this never double-fetches.
const { savedBooks } = useBooks()

// ── Identity ────────────────────────────────────────────────────────────────
const displayName = computed(() => {
  if (isSelf.value) {
    return props.self?.profile?.display_name || props.self?.profile?.username || emailName.value || 'You'
  }
  return props.friend?.display_name || props.friend?.username || 'A gardener'
})
const emailName = computed(() => (props.self?.email ? props.self.email.split('@')[0] : ''))
const username = computed(() =>
  isSelf.value ? props.self?.profile?.username || null : props.friend?.username || null
)
const seed = computed(() => (isSelf.value ? props.self?.userId || '' : props.friend?.friend_id || ''))
const avatarHours = computed(() => (isSelf.value ? props.self?.totalHours ?? null : null))
const avatarVariant = computed(() =>
  isSelf.value ? props.self?.profile?.avatar_variant ?? null : props.friend?.avatar_variant ?? null
)
const streak = computed(() => (isSelf.value ? props.self?.streak || 0 : props.friend?.current_streak || 0))
const plantedLabel = computed(() => (isSelf.value ? plantedOnLabel(props.self?.createdAt) : null))

// ── Bio editing (self) ──────────────────────────────────────────────────────
const bioText = computed(() =>
  isSelf.value ? props.self?.profile?.bio || '' : props.friend?.bio || ''
)
const bioEditing = ref(false)
const bioDraft = ref('')
function startBioEdit() {
  bioDraft.value = bioText.value
  bioEditing.value = true
}
function saveBio() {
  emit('save-bio', bioDraft.value.trim())
  bioEditing.value = false
}

// ── Garden name editing (self) ──────────────────────────────────────────────
const gardenName = computed(() => (props.self?.profile?.garden_name || '').trim())
const gardenNameEditing = ref(false)
const gardenNameDraft = ref('')
function startGardenNameEdit() {
  gardenNameDraft.value = gardenName.value
  gardenNameEditing.value = true
}
function saveGardenName() {
  // Empty string clears the field — App.vue writes null in that case so the
  // header falls back to the static "My Garden" copy.
  emit('save-garden-name', gardenNameDraft.value.trim())
  gardenNameEditing.value = false
}
// Reset the editor whenever the modal is reopened.
watch(() => props.visible, (v) => {
  if (!v) {
    bioEditing.value = false
    gardenNameEditing.value = false
  }
})

function pickVariant(i) {
  emit('save-variant', avatarVariant.value === i ? null : i)
}

// ── Self derived views ──────────────────────────────────────────────────────
const flowers = computed(() =>
  isSelf.value ? pressedFlowers(props.self?.entries || [], props.self?.languages || []) : []
)
const milestones = computed(() =>
  isSelf.value
    ? selfMilestones({
        entries: props.self?.entries || [],
        languages: props.self?.languages || [],
        savedBooks: savedBooks.value,
        nativeLanguage: props.self?.nativeLanguage,
      })
    : []
)
// ── Stat tiles ──────────────────────────────────────────────────────────────
// Friend mode only (see the template).
const statTiles = computed(() => {
  return [
    { label: 'this week', value: fmtHours(props.friend?.minutes_this_week) },
    { label: 'top language', value: topLanguageName.value || '—' },
    { label: 'streak', value: streak.value > 0 ? streak.value + 'd' : '—' },
  ]
})

// ── Friend derived views ────────────────────────────────────────────────────
const friendLanguages = computed(() => props.friend?.active_languages || [])
const friendGardenName = computed(() => (props.friend?.garden_name || '').trim())
// Books the friend is currently reading (or has finished), fed by the
// circle_books RPC and indexed by friend_id. Only books with status 'reading'
// or 'read' are returned by the RPC, so this list is already filtered.
const friendBooks = computed(() => {
  if (isSelf.value || !social) return []
  const fid = props.friend?.friend_id
  if (!fid) return []
  return (social.circleBooks?.value?.[fid] || []).slice().sort((a, b) => {
    // Currently reading first, finished at the tail.
    if (a.status !== b.status) return a.status === 'reading' ? -1 : 1
    return 0
  })
})

function bookPct(book) {
  if (!book.totalPages) return 0
  return Math.min(100, Math.max(0, ((book.currentPage || 0) / book.totalPages) * 100))
}

// Friend's book covers use a neutral stone dot for the language hint — the
// friend's own Garten language colours aren't exposed to the client (only
// safe aggregates cross the RLS boundary in circle_books), so we can't
// match a friend's tracked-language colour the way the self nightstand
// does. The cover image + title do most of the identity work; the dot is
// a quiet placeholder so the layout matches the self nightstand.
function friendBookColor() {
  return '#a8a29e'
}

const topLanguageName = computed(() => {
  const bd = social?.circleBreakdown?.value?.[props.friend?.friend_id]
  return bd?.languages?.[0]?.name || props.friend?.active_languages?.[0]?.name || null
})

// ── Helpers ─────────────────────────────────────────────────────────────────
const ICONS = { clock: Clock, flame: Flame, sprout: Sprout, book: BookOpen }
function milestoneIcon(name) {
  return ICONS[name] || Sprout
}

function close() {
  emit('close')
}

function fmtHours(mins) {
  const m = Number(mins) || 0
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h && r) return `${h}h ${r}m`
  if (h) return `${h}h`
  return `${r}m`
}
function fmtBloomedAt(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })
}
</script>
