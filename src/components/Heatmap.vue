<template>
  <div>
    <div class="flex items-center justify-between mb-4 gap-3 flex-wrap">
      <h3 class="gp-title text-lg">Your Garden</h3>
      <div class="flex items-center gap-2 text-sm flex-wrap">
          <div v-if="!useMosaic" class="flex items-center gap-1">
          <span class="text-stone-400 text-xs">Less</span>
          <div class="flex gap-1">
            <div v-for="(level, index) in legendTiles" :key="index"
              :style="{ ...level, width: '12px', height: '12px' }"
            ></div>
          </div>
          <span class="text-stone-400 text-xs">More</span>
        </div>
        <div v-else class="flex items-center gap-1.5 flex-wrap">
          <span class="text-xs text-stone-400">Active:</span>
          <span v-for="(lang, i) in activeLanguages" :key="lang.id" class="flex items-center gap-1">
            <span class="w-2.5 h-2.5 inline-block flex-shrink-0" :style="{ backgroundColor: lang.color }"></span>
            <span class="text-xs text-stone-500">{{ nameFor(lang.id) }}</span>
            <span v-if="i < activeLanguages.length - 1" class="text-stone-300">·</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Month View -->
    <!-- A swipeable strip: last month | this month | next month, centred on
         the viewed month. Swiping onto a neighbour moves the timeframe there
         and the strip re-centres, so it scrolls on forever both ways. -->
    <div
      v-if="viewMode === 'month'"
      ref="monthStripEl"
      class="relative flex gap-4 overflow-x-auto before:content-[''] after:content-[''] before:shrink-0 after:shrink-0 before:basis-[max(7%,calc(50%_-_385px))] after:basis-[max(7%,calc(50%_-_385px))] snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      @scroll="onMonthScroll"
      @scrollend="settleMonth"
    >
      <div v-for="(pane, pi) in monthPanes" :key="pane.key"
        class="snap-center shrink-0 w-[86%] max-w-[770px] py-1 transition-opacity duration-150"
        :class="pi === visiblePane ? '' : 'opacity-60'"
        :aria-hidden="pane.offset !== 0"
      >
        <div class="text-xs font-semibold text-muted mb-1.5 font-mono uppercase tracking-wide">{{ pane.label }}</div>
        <div class="flex gap-1 mb-1">
          <div v-for="day in dayLabels" :key="day"
            class="flex-1 text-xs text-stone-400 text-center py-1 font-medium"
          >
            {{ day }}
          </div>
        </div>
        <div v-for="(week, wi) in pane.weeks" :key="wi" class="flex gap-1 mb-1">
          <div v-for="(day, di) in week" :key="di"
            class="flex-1 aspect-square cursor-pointer relative overflow-hidden"
            :class="{
              'opacity-0 pointer-events-none': !day.inRange,
              'hm-today': day.date === todayStr
            }"
            :style="day.inRange ? dayTileStyle(day, 16) : { background: 'transparent' }"
            @mouseenter="day.inRange && hoverShow(day, $event)"
            @mouseleave="hoverHide()"
            @click="day.inRange && toggleTooltip(day, $event)"
          >
            <div v-if="day.inRange" class="absolute inset-0 pointer-events-none">
              <span
                class="absolute top-1 left-1.5 font-mono text-[11px] font-semibold leading-none select-none z-10"
                :class="day.totalMinutes > 0 ? 'hm-num' : 'text-muted'"
              >
                {{ getDayNumber(day) }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Quarter View -->
    <div v-if="viewMode === 'quarter'" class="relative">
      <div v-show="fade.left" class="pointer-events-none absolute inset-y-0 left-0 z-20 border-l-2 border-ink"></div>
      <div v-show="fade.right" class="pointer-events-none absolute inset-y-0 right-0 z-20 border-r-2 border-ink"></div>
      <div ref="scrollEl" @scroll="updateFade" class="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div class="flex gap-8 justify-center">
        <div v-for="(monthData, mi) in quarterMonths" :key="mi" class="flex-shrink-0 min-w-0">
          <div class="text-sm font-medium text-stone-600 mb-2 text-center">{{ monthData.label }}</div>
          <div class="flex gap-1">
            <div class="flex flex-col gap-1 mr-1">
              <div :style="{ height: dayLabelSizeQ + 'px' }"></div>
              <div v-for="day in dayLabels" :key="day"
                class="text-xs text-stone-400 flex items-center"
                :style="{ height: cellSizeQ + 'px' }"
              >
                {{ day }}
              </div>
            </div>
            <div class="flex gap-1">
              <div v-for="(week, wi) in monthData.weeks" :key="wi" class="flex flex-col gap-1">
                <div :style="{ height: dayLabelSizeQ + 'px' }"></div>
                <div v-for="(day, di) in week" :key="di"
                  class="cursor-pointer relative overflow-hidden"
                  :data-today="day.date === todayStr && day.inRange ? '' : null"
                  :class="{
                    'opacity-0 pointer-events-none': !day.inRange,
                    'hm-today': day.date === todayStr
                  }"
                  :style="day.inRange ? { ...dayTileStyle(day, 12), width: cellSizeQ + 'px', height: cellSizeQ + 'px' } : { width: cellSizeQ + 'px', height: cellSizeQ + 'px', background: 'transparent' }"
                  @mouseenter="day.inRange && hoverShow(day, $event)"
                  @mouseleave="hoverHide()"
                  @click="day.inRange && toggleTooltip(day, $event)"
                >
                  <div v-if="day.inRange" class="absolute inset-0 pointer-events-none">
                    <span class="absolute top-px left-0.5 text-[6px] font-medium text-stone-500/70 leading-none select-none z-10">
                      {{ getDayNumber(day) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>

    <!-- Year View -->
    <div v-if="viewMode === 'year'" class="relative">
      <div v-show="fade.left" class="pointer-events-none absolute inset-y-0 left-0 z-20 border-l-2 border-ink"></div>
      <div v-show="fade.right" class="pointer-events-none absolute inset-y-0 right-0 z-20 border-r-2 border-ink"></div>
      <div ref="scrollEl" @scroll="updateFade" class="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div class="w-full">
        <div class="flex gap-1">
          <div class="flex flex-col gap-1 mr-2">
            <div class="h-3"></div>
            <div v-for="day in dayLabels" :key="day" class="h-3 text-xs text-stone-400 flex items-center">
              {{ day }}
            </div>
          </div>
          <div class="flex gap-1">
            <div v-for="(week, wi) in weeks" :key="wi" class="flex flex-col gap-1">
              <div v-if="monthStartLabel(week)" class="h-3 text-xs text-stone-400 whitespace-nowrap">{{ monthStartLabel(week) }}</div>
              <div v-else class="h-3"></div>
              <div v-for="(day, di) in week" :key="di"
                class="garden-cell w-3 h-3 cursor-pointer relative overflow-hidden"
                :data-today="day.date === todayStr && day.inRange ? '' : null"
                :class="{
                  'opacity-0 pointer-events-none': !day.inRange,
                  'hm-today': day.date === todayStr
                }"
                :style="day.inRange ? dayTileStyle(day, 6) : { background: 'transparent' }"
                @mouseenter="day.inRange && hoverShow(day, $event)"
                @mouseleave="hoverHide()"
                @click="day.inRange && toggleTooltip(day, $event)"
              >
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="tooltip"
      class="fixed z-50 px-3 py-2.5 bg-ink text-paper text-xs rounded-lg pointer-events-none leading-relaxed"
      :style="{
        left: tooltip.x + 'px',
        top: tooltip.y + 'px',
        transform: 'translateX(-50%)' + (tooltip.above ? ' translateY(-100%)' : ''),
        maxWidth: 'min(90vw, 340px)',
        minWidth: '160px'
      }"
    >
      <div class="font-semibold">{{ tooltip.day.date }}</div>
      <div v-if="tooltip.day.totalMinutes === 0">No activity</div>
      <div v-else>
        <div>Total: {{ formatTime(tooltip.day.totalMinutes) }}</div>
        <div v-for="(activity, idx) in tooltip.day.activities" :key="idx" class="text-stone-300 truncate">
          {{ activity.language }} {{ activity.type }}: {{ formatTime(activity.minutes) }}
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { localDateStr, daysBetween, getMonthRange, getQuarterRange, getYearRange } from '../lib/date.js'
import { tilePixels, tileBands, tileFade } from '../lib/tileArt.js'
import { useLanguageLookup } from '../composables/useLanguageLookup.js'
import { groupActivitiesByLanguageId } from '../lib/heatmap.js'

const props = defineProps({
  entries: { type: Array, required: true },
  languages: { type: Array, required: true },
  filter: { type: Object, default: () => ({ language: null, types: [] }) },
  viewMode: { type: String, default: 'month' },
  viewDate: { type: Date, default: () => new Date() }
})
const emit = defineEmits(['navigate'])

const { nameFor, colorFor, languageFor } = useLanguageLookup(() => props.languages)

const todayStr = localDateStr(new Date())
const tooltip = ref(null)
// "pinned" = surfaced by a tap/click rather than a passing hover. A pinned
// tooltip ignores mouseleave so it survives on touch (where there is no hover)
// and is dismissed explicitly by tapping the cell again or anywhere outside.
const pinned = ref(false)
let scrollCleanup = null

const positionTooltip = (day, event) => {
  const cell = event.currentTarget
  const rect = cell.getBoundingClientRect()
  const above = rect.top > window.innerHeight / 2

  if (scrollCleanup) {
    window.removeEventListener('scroll', scrollCleanup)
  }

  scrollCleanup = () => hideTooltip()
  window.addEventListener('scroll', scrollCleanup, { passive: true })

  const halfW = 100
  const x = Math.max(10 + halfW, Math.min(rect.left + rect.width / 2, window.innerWidth - 10 - halfW))
  const y = above ? rect.top - 8 : rect.bottom + 8

  tooltip.value = { day, x, y, above }
}

// Hover (desktop) — never overrides a pinned tooltip.
const hoverShow = (day, event) => {
  if (pinned.value) return
  positionTooltip(day, event)
}

const hoverHide = () => {
  if (pinned.value) return
  hideTooltip()
}

// Tap / click — works on every device. Toggles the same day off, otherwise
// pins the tapped day. stopPropagation keeps the document dismiss handler from
// firing for the very tap that opened it.
const toggleTooltip = (day, event) => {
  event.stopPropagation()
  if (pinned.value && tooltip.value && tooltip.value.day.date === day.date) {
    hideTooltip()
  } else {
    pinned.value = true
    positionTooltip(day, event)
  }
}

const hideTooltip = () => {
  if (scrollCleanup) {
    window.removeEventListener('scroll', scrollCleanup)
    scrollCleanup = null
  }
  pinned.value = false
  tooltip.value = null
}

// Dismiss a pinned tooltip when tapping/clicking anywhere outside a cell.
const onDocPointerDown = () => {
  if (pinned.value) hideTooltip()
}

// Edge-fade affordance: quarter/year views scroll horizontally with the
// scrollbar hidden, so a fade on each overflowing edge signals "more this way".
const scrollEl = ref(null)
const fade = ref({ left: false, right: false })
const updateFade = () => {
  const el = scrollEl.value
  if (!el) { fade.value = { left: false, right: false }; return }
  const maxScroll = el.scrollWidth - el.clientWidth
  fade.value = {
    left: el.scrollLeft > 1,
    right: el.scrollLeft < maxScroll - 1,
  }
}
const onResize = () => updateFade()

onMounted(() => {
  document.addEventListener('click', onDocPointerDown)
  window.addEventListener('resize', onResize)
  nextTick(updateFade)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocPointerDown)
  window.removeEventListener('resize', onResize)
  if (scrollCleanup) window.removeEventListener('scroll', scrollCleanup)
})

const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayLabelSizeQ = 16
const cellSizeQ = 24 // 12 tile pixels at 2 screen px each

const getLanguageActivities = (day) => {
  // Group by language id, not by display name. The day.activities we
  // receive are built via nameFor() above, so `a.language` is the
  // nickname-or-canonical display label — comparing it against
  // l.name (canonical) would miss every language the user has
  // nicknamed, and the gradient / mosaic would fall back to the
  // default green for those cells. The grouping helper lives in
  // src/lib/heatmap.js with a regression test.
  return groupActivitiesByLanguageId(day.activities, props.languages, nameFor)
}

const getDayNumber = (day) => {
  return parseInt(day.date.split('-')[2], 10)
}

// Calendar tiles are pixel art ("sunset bands", src/lib/tileArt.js): painted
// once per distinct look onto a tiny canvas and reused as a data URL, so a
// year of days costs a handful of images, not 365 canvases.
const tileCache = new Map()
const tileImageStyle = ({ bands, minutes, size, streak }) => {
  const studied = minutes > 0 && bands.length > 0
  const key = studied
    ? `${size}|${tileFade(minutes)}|${streak ? 1 : 0}|${bands.map(b => `${b.color}:${b.share.toFixed(3)}`).join(',')}`
    : `${size}|empty`
  let url = tileCache.get(key)
  if (!url && typeof document !== 'undefined') {
    const rows = tilePixels({ bands, minutes, size, streak })
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (ctx) {
      rows.forEach((row, y) => row.forEach((c, x) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1) }))
      url = canvas.toDataURL()
      tileCache.set(key, url)
    }
  }
  if (!url) return { background: '#e8ebdf' }
  return { backgroundImage: `url(${url})`, backgroundSize: '100% 100%', imageRendering: 'pixelated' }
}

// One language's colour when filtered to it (or when only one is active),
// otherwise each language's share of the day as stripes.
const singleColor = () => {
  const lang = props.filter.language ? languageFor(props.filter.language) : activeLanguages.value[0]
  return lang?.color || '#16a34a'
}
const dayTileStyle = (day, size) => {
  const minutes = day.totalMinutes
  const bands = minutes <= 0 ? []
    : useMosaic.value ? tileBands(getLanguageActivities(day), colorFor)
    : tileBands({ only: minutes }, singleColor)
  return tileImageStyle({ bands, minutes, size, streak: minutes > 0 && streakDaysSet.value.has(day.date) })
}

// Less → More legend for the single-language view, drawn with the same tiles.
const legendTiles = computed(() => {
  const color = singleColor()
  return [0, 10, 30, 60, 120].map(minutes => tileImageStyle({
    bands: minutes ? tileBands({ only: minutes }, () => color) : [],
    minutes,
    size: 6,
    streak: false,
  }))
})

const useMosaic = computed(() =>
  !props.filter.language && activeLanguages.value.length > 1
)

const streakDaysSet = computed(() => {
  const dates = [...new Set(props.entries.map(e => e.date))].sort()
  const inStreak = new Set()
  let current = []
  for (let i = 0; i < dates.length; i++) {
    if (i === 0 || daysBetween(dates[i - 1], dates[i]) === 1) {
      current.push(dates[i])
    } else {
      if (current.length >= 3) current.forEach(d => inStreak.add(d))
      current = [dates[i]]
    }
  }
  if (current.length >= 3) current.forEach(d => inStreak.add(d))
  return inStreak
})

const activeLanguages = computed(() => {
  const activeIds = new Set(props.entries.map(e => e.languageId))
  return props.languages.filter(l => activeIds.has(l.id))
})

function generateWeeks(startDate, endDate) {
  const alignedStart = new Date(startDate)
  const dayOfWeek = alignedStart.getDay()
  const diff = alignedStart.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1)
  alignedStart.setDate(diff)

  const weeks = []
  let currentWeek = []
  let currentDate = new Date(alignedStart)

  while (currentDate <= endDate || currentWeek.length > 0) {
    if (currentWeek.length === 7) {
      weeks.push(currentWeek)
      currentWeek = []
      if (currentDate > endDate) break
    }

    const dateStr = localDateStr(currentDate)
    const inRange = currentDate >= startDate && currentDate <= endDate
    const dayEntries = inRange ? getEntriesForDate(dateStr) : []
    const totalMinutes = dayEntries.reduce((sum, e) => sum + (e.hours * 60 + e.minutes), 0)
    const activities = dayEntries.map(e => {
      return { language: nameFor(e.languageId), type: e.type, minutes: e.hours * 60 + e.minutes }
    })

    currentWeek.push({ date: dateStr, totalMinutes, activities, month: currentDate.getMonth(), inRange })
    currentDate.setDate(currentDate.getDate() + 1)
  }

  if (currentWeek.length > 0) weeks.push(currentWeek)
  return weeks
}

const dateRange = computed(() => {
  switch (props.viewMode) {
    case 'month': return getMonthRange(props.viewDate)
    case 'quarter': return getQuarterRange(props.viewDate)
    case 'year': return getYearRange(props.viewDate)
    default: return getMonthRange(props.viewDate)
  }
})

const weeks = computed(() => generateWeeks(dateRange.value.start, dateRange.value.end))

const quarterMonths = computed(() => {
  if (props.viewMode !== 'quarter') return []
  const { start } = getQuarterRange(props.viewDate)
  const months = []
  for (let i = 0; i < 3; i++) {
    const monthDate = new Date(start.getFullYear(), start.getMonth() + i, 1)
    const range = getMonthRange(monthDate)
    const monthLabel = monthDate.toLocaleString('default', { month: 'short' })
    months.push({ label: monthLabel, weeks: generateWeeks(range.start, range.end) })
  }
  return months
})

const getEntriesForDate = (dateStr) => {
  return props.entries.filter(entry => {
    if (entry.date !== dateStr) return false
    if (props.filter.language && entry.languageId !== props.filter.language) return false
    if (props.filter.types && props.filter.types.length > 0 && !props.filter.types.includes(entry.type)) return false
    return true
  })
}

// Year view: name a month above the week its 1st falls in.
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthStartLabel = (week) => {
  const first = week.find(d => d.inRange && d.date.endsWith('-01'))
  return first ? MONTH_NAMES[first.month] : ''
}

// Month view strip: the viewed month with its neighbours either side.
const monthPanes = computed(() => {
  if (props.viewMode !== 'month') return []
  const base = props.viewDate
  return [-1, 0, 1].map(offset => {
    const monthDate = new Date(base.getFullYear(), base.getMonth() + offset, 1)
    const range = getMonthRange(monthDate)
    return {
      offset,
      key: `${monthDate.getFullYear()}-${monthDate.getMonth()}`,
      label: monthDate.toLocaleString('default', { month: 'long', year: 'numeric' }),
      weeks: generateWeeks(range.start, range.end),
    }
  })
})

const monthStripEl = ref(null)
let recentring = false
let monthScrollTimer = null
// Which pane is nearest the strip's centre right now, so the month under
// the finger brightens as it arrives rather than after the swipe settles.
const visiblePane = ref(1)

// Spacers (::before/::after) pad the strip by half the leftover width (7%
// beside 86% panes, more once they cap at 770px) so the end panes can snap
// to the centre too; before, they rested flush with the edge and jumped on
// re-centre. Pseudo-elements, not padding: percentage padding would shrink
// the panes, and they don't show up in el.children.
const nearestPane = () => {
  const el = monthStripEl.value
  if (!el) return 1
  const mid = el.scrollLeft + el.clientWidth / 2
  let nearest = 1
  let best = Infinity
  Array.from(el.children).forEach((pane, i) => {
    const d = Math.abs(pane.offsetLeft + pane.clientWidth / 2 - mid)
    if (d < best) { best = d; nearest = i }
  })
  return nearest
}

// Put the middle (viewed) month in the centre of the strip, instantly.
const centerMonth = () => {
  const el = monthStripEl.value
  const pane = el?.children?.[1]
  if (!el || !pane) return
  recentring = true
  visiblePane.value = 1
  el.scrollTo({ left: pane.offsetLeft - (el.clientWidth - pane.clientWidth) / 2, behavior: 'instant' })
  requestAnimationFrame(() => requestAnimationFrame(() => { recentring = false }))
}

// When a swipe settles on a neighbour, move the timeframe there; the panes
// then re-key and the strip re-centres on the new month.
const settleMonth = () => {
  clearTimeout(monthScrollTimer)
  if (recentring || !monthStripEl.value) return
  const nearest = nearestPane()
  if (nearest !== 1) emit('navigate', nearest - 1)
}

const onMonthScroll = () => {
  if (recentring) return
  if (tooltip.value) hideTooltip()
  visiblePane.value = nearestPane()
  // scrollend settles it where supported; this timer is the fallback.
  clearTimeout(monthScrollTimer)
  monthScrollTimer = setTimeout(settleMonth, 140)
}

// Quarter and year views open scrolled to today (start of the range when
// today isn't in it).
const scrollToToday = () => {
  const el = scrollEl.value
  if (!el) return
  const cell = el.querySelector('[data-today]')
  if (cell) {
    const box = el.getBoundingClientRect()
    const c = cell.getBoundingClientRect()
    el.scrollLeft += (c.left + c.width / 2) - (box.left + el.clientWidth / 2)
  } else {
    el.scrollLeft = 0
  }
  updateFade()
}

watch(
  () => [props.viewMode, props.viewDate?.getTime?.(), monthPanes.value.map(p => p.key).join()],
  () => nextTick(() => (props.viewMode === 'month' ? centerMonth() : scrollToToday())),
  { flush: 'post' }
)
onMounted(() => nextTick(() => (props.viewMode === 'month' ? centerMonth() : scrollToToday())))
onBeforeUnmount(() => clearTimeout(monthScrollTimer))

const formatTime = (minutes) => {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

// Re-evaluate the scroll fades whenever the rendered content or view changes
// (declared here so the immediate watch run sees weeks/quarterMonths defined).
watch(
  () => [props.viewMode, props.filter, weeks.value, quarterMonths.value],
  () => nextTick(updateFade),
  { deep: true }
)
</script>

<style scoped>
/* Streak days carry a gold sparkle inside their tile art (tileArt.js), so
   there's no ring here. Today gets a hard ink frame drawn outside the tile. */
.hm-today {
  outline: 2px solid #1b211d;
  outline-offset: 1px;
  z-index: 1;
}
/* Day number on a coloured tile: white with a 1px pixel outline, readable on
   any language colour. */
.hm-num {
  color: #fff;
  text-shadow: 1px 0 0 #1b211d, -1px 0 0 #1b211d, 0 1px 0 #1b211d, 0 -1px 0 #1b211d;
}
</style>
