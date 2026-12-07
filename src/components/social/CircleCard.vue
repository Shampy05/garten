<template>
  <div class="gp-card gp-pad">
    <div class="flex items-center justify-between gap-3 mb-4">
      <div class="min-w-0">
        <h3 class="gp-title text-lg">Your circle</h3>
        <p class="text-xs text-stone-500 mt-0.5">Tap a friend to visit their garden.</p>
      </div>
      <div class="inline-flex items-center p-0.5 rounded-lg bg-stone-100 flex-shrink-0">
        <button
          v-for="w in windows"
          :key="w.key"
          @click="setWindow(w.key)"
          class="px-2.5 py-1 rounded-md text-xs font-medium transition-all"
          :class="window === w.key
            ? 'bg-white text-stone-800 shadow-sm'
            : 'text-stone-500 hover:text-stone-700'"
        >
          {{ w.label }}
        </button>
      </div>
    </div>

    <div v-if="leaderboard.length === 0" class="text-center py-8 text-stone-400">
      <Sprout :size="28" class="mx-auto mb-2 text-stone-300" />
      <p class="text-sm">No circle activity yet.</p>
    </div>

    <div v-else class="space-y-2">
      <div
        v-for="row in leaderboard"
        :key="row.user_id"
        class="group rounded-xl border transition-colors"
        :class="rowClasses(row)"
      >
        <!-- Summary row: rank | avatar | name + streak | hours | expand | remove -->
        <div class="p-3">
          <div class="flex items-center gap-3">
            <div
              class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 bg-stone-100 text-stone-500"
            >
              {{ row.rank }}
            </div>

            <!-- Avatar + name: one button that opens the friend's profile
                 (which leads with their garden). -->
            <button
              v-if="!row.isSelf"
              type="button"
              class="flex items-center gap-3 min-w-0 flex-1 text-left group/name"
              :title="`Visit ${nameOf(row)}'s garden`"
              @click="openProfile(row)"
            >
              <BloomAvatar :seed="row.user_id" :size="36" :name="nameOf(row)" :variant="row.avatar_variant" class="block flex-shrink-0" />
              <span class="min-w-0">
                <span class="flex items-center gap-2 min-w-0">
                  <span class="text-sm font-medium text-stone-700 group-hover/name:text-garden-700 truncate transition-colors">{{ nameOf(row) }}</span>
                  <span v-if="row.current_streak > 0" class="text-xs font-medium text-orange-500 flex-shrink-0" :title="row.current_streak + ' day streak'">
                    {{ row.current_streak }}d
                  </span>
                </span>
                <span v-if="!hasDetail(row)" class="block text-xs text-stone-400 italic truncate mt-0.5">{{ quietLabel(row) }}</span>
              </span>
            </button>
            <div v-else class="flex items-center gap-3 min-w-0 flex-1">
              <BloomAvatar :seed="row.user_id" :size="36" :variant="row.avatar_variant" class="flex-shrink-0" />
              <span class="flex items-center gap-2 min-w-0">
                <span class="text-sm font-medium text-stone-700 truncate">You</span>
                <span v-if="row.current_streak > 0" class="text-xs font-medium text-orange-500 flex-shrink-0">
                  {{ row.current_streak }}d
                </span>
              </span>
            </div>

            <div class="text-right flex-shrink-0">
              <div class="text-sm font-bold text-stone-800 tabular-nums">{{ fmtHours(row.minutes) }}</div>
              <div class="text-[10px] text-stone-400 uppercase tracking-wide">hours</div>
            </div>

            <button
              v-if="hasDetail(row)"
              type="button"
              class="flex-shrink-0 p-0.5 text-stone-300 hover:text-stone-500 transition-colors"
              :title="expanded[row.user_id] ? 'Collapse' : 'Show what they grew'"
              :aria-expanded="!!expanded[row.user_id]"
              @click="toggle(row)"
            >
              <ChevronDown
                :size="15"
                class="transition-transform duration-200"
                :class="{ 'rotate-180': expanded[row.user_id] }"
              />
            </button>

            <button
              v-if="!row.isSelf && friendshipFor(row)"
              type="button"
              @click="removeTarget = friendshipFor(row)"
              class="flex-shrink-0 text-stone-300 hover:text-red-500 p-1 rounded-lg transition-colors sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
              :title="`Remove ${nameOf(row)}`"
              :aria-label="`Remove ${nameOf(row)} from your circle`"
            >
              <X :size="14" />
            </button>
          </div>

          <!-- Language-mix ribbon: who's all-in on one language vs spread
               across many. Colour only; the numbers live behind the chevron. -->
          <div
            v-if="hasDetail(row)"
            class="mt-2.5 flex gap-px h-2 overflow-hidden bg-stone-100"
          >
            <div
              v-for="l in langs(row)"
              :key="l.name"
              class="h-2"
              :style="{ width: pct(row, l.minutes) + '%', backgroundColor: l.color }"
              :title="`${l.name} · ${fmtHours(l.minutes)}`"
            ></div>
          </div>
        </div>

        <div
          v-if="expanded[row.user_id] && hasDetail(row)"
          class="px-3 pb-3 -mt-0.5 space-y-2.5 animate-fade-up"
        >
          <div class="flex flex-wrap gap-x-3 gap-y-1">
            <span
              v-for="l in langs(row)"
              :key="l.name"
              class="inline-flex items-center gap-1.5 text-xs text-stone-500"
            >
              <span class="w-2 h-2 rounded-full" :style="{ backgroundColor: l.color }"></span>
              <span class="text-stone-600 font-medium">{{ l.name }}</span>
              <span class="tabular-nums">{{ fmtHours(l.minutes) }}</span>
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 pt-2 border-t border-line">
            <template v-for="(a, i) in acts(row)" :key="a.type">
              <span>
                <span class="text-stone-600 font-medium capitalize">{{ a.type }}</span>
                <span class="tabular-nums ml-1">{{ fmtHours(a.minutes) }}</span>
              </span>
              <span v-if="i < acts(row).length - 1" class="text-stone-300">·</span>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>

  <ConfirmDialog
    :visible="!!removeTarget"
    title="Remove friend?"
    :message="removeTarget
      ? `This removes ${removeTarget.display_name || removeTarget.username} from your garden circle. You can always reconnect later.`
      : ''"
    confirm-label="Remove"
    danger
    @confirm="executeRemove"
    @cancel="removeTarget = null"
  />
</template>

<script setup>
// The Friends tab's one list: every gardener in your circle (you included),
// ranked by hours for the chosen window. Replaces the separate "Your friends"
// list and "Leaderboard" cards, which showed the same people twice. Ranks stay
// calm (neutral chips, only your own row ringed): collaborative, not
// competitive. Tapping a friend opens their profile, which leads with their
// garden.
import { inject, ref } from 'vue'
import { ChevronDown, Sprout, X } from 'lucide-vue-next'
import BloomAvatar from '../BloomAvatar.vue'
import ConfirmDialog from '../ConfirmDialog.vue'

const emit = defineEmits(['open-profile'])

const social = inject('social')
// circle_leaderboard returns every accepted friend (0 minutes included) plus
// you, so it doubles as the friends list.
const { leaderboard, leaderboardWindow, circleBreakdown, friends } = social

const window = leaderboardWindow
const windows = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'all_time', label: 'All time' }
]

// Per-row open state (keyed by user_id) so expanding one gardener never
// collapses another — you can compare several side by side.
const expanded = ref({})

function setWindow(w) {
  if (window.value === w) return
  expanded.value = {}
  social.loadLeaderboard(w)
}

function toggle(row) {
  if (!hasDetail(row)) return
  expanded.value[row.user_id] = !expanded.value[row.user_id]
}

function openProfile(row) {
  if (row.isSelf) return
  emit('open-profile', row.user_id)
}

function nameOf(row) {
  return row.display_name || row.username
}

// The friends_overview row carries the friendship id (for removal) and
// last-active date; the leaderboard row doesn't.
function friendshipFor(row) {
  return friends.value.find((f) => f.friend_id === row.user_id) || null
}

const removeTarget = ref(null)
function executeRemove() {
  if (removeTarget.value) social.removeFriendship(removeTarget.value.friendship_id)
  removeTarget.value = null
}

// Shown in place of the ribbon when a friend logged nothing in this window.
// Date math mirrors lib/date.js (local, day-granular).
function quietLabel(row) {
  const f = friendshipFor(row)
  if (!f?.last_active) return 'No sessions yet'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const last = new Date(f.last_active + 'T00:00:00')
  const diff = Math.round((today - last) / 86400000)
  if (diff <= 0) return 'Active today'
  if (diff === 1) return 'Active yesterday'
  if (diff < 14) return `Active ${diff}d ago`
  return 'Resting this fortnight'
}

// Per-gardener texture, defensively defaulted while the breakdown loads.
function detail(row) {
  return circleBreakdown.value[row.user_id] || null
}
function langs(row) {
  return detail(row)?.languages || []
}
function acts(row) {
  return detail(row)?.activities || []
}
function hasDetail(row) {
  return langs(row).length > 0
}
function pct(row, mins) {
  const total = detail(row)?.total || 0
  if (total <= 0) return 0
  // Floor a hair so a sliver language still paints; widths are visual, not exact.
  return Math.max(2, (mins / total) * 100)
}

function rowClasses(row) {
  if (row.isSelf) return 'bg-garden-50/50 border-garden-200 ring-1 ring-garden-100'
  return 'bg-white border-stone-100 hover:border-stone-200'
}

function fmtHours(mins) {
  const m = Number(mins) || 0
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h && r) return `${h}h ${r}m`
  if (h) return `${h}h`
  return `${r}m`
}
</script>
