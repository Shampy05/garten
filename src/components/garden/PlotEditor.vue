<template>
  <Teleport to="body">
    <div v-if="visible && language" class="fixed inset-0 z-[60] flex items-end sm:items-center justify-center px-0 sm:px-4">
      <div class="absolute inset-0 bg-ink/40" @click="close"></div>
      <div
        class="relative bg-paper rounded-t-2xl sm:rounded-2xl shadow-xl border border-ink w-full max-w-lg z-10 max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        :aria-label="`Customise your ${name} plot`"
      >
        <!-- Header -->
        <div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2.5 h-2.5 shrink-0" :style="{ backgroundColor: language.color }"></span>
            <h3 class="gp-title truncate" style="unicode-bidi: plaintext">{{ name }}</h3>
          </div>
          <div class="flex items-center gap-2">
            <span v-if="gp.available.value" class="seed-pill" :title="'Seeds to spend'">
              <span class="tabular-nums">{{ formatSeeds(gp.state.value.balance) }}</span> seeds
            </span>
            <button @click="close" class="gp-icon-btn w-8 h-8" aria-label="Close">
              <X :size="18" />
            </button>
          </div>
        </div>

        <div class="overflow-y-auto">
          <!-- Plot + tap grid (the grid only when decorations exist, i.e. the
               seeds economy is set up; the style picker works without it) -->
          <div class="relative">
            <PlotView :scene="scene" :highlight="selectedId" :aria-label="`${name} plot`" />
            <div v-if="gp.available.value" class="absolute inset-x-0 bottom-0 top-1/2 grid grid-cols-10 grid-rows-3">
              <button
                v-for="cell in cells"
                :key="`${cell.x}-${cell.y}`"
                class="plot-cell"
                :class="cellClass(cell)"
                :aria-label="cellLabel(cell)"
                @click="onCell(cell)"
              ></button>
            </div>
          </div>

          <!-- Context line / selected-item actions -->
          <div v-if="gp.available.value" class="px-4 py-3 border-b border-line min-h-[3.25rem] flex items-center gap-2">
            <template v-if="selected && mode === 'selected'">
              <span class="text-sm text-stone-700 font-medium truncate flex-1">{{ titleFor(selected.itemKey) }}</span>
              <button class="editor-btn" @click="mode = 'moving'"><Move :size="14" /> Move</button>
              <button class="editor-btn" @click="gp.flip(selected.id)"><FlipHorizontal :size="14" /> Flip</button>
              <button class="editor-btn" @click="toTray(selected.id)"><Undo2 :size="14" /> To tray</button>
            </template>
            <p v-else class="text-sm text-stone-500 flex-1">{{ hint }}</p>
            <button v-if="mode === 'placing' || mode === 'moving'" class="editor-btn" @click="reset">Cancel</button>
          </div>

          <!-- Tray / Shop -->
          <div class="px-4 pt-3 pb-5">
            <div v-if="tabs.length > 1" class="flex gap-5 border-b border-line mb-3" role="tablist">
              <button
                v-for="t in tabs"
                :key="t.key"
                role="tab"
                :aria-selected="tab === t.key"
                class="pb-2 -mb-px border-b-2 text-sm font-semibold transition-colors"
                :class="tab === t.key ? 'border-ink text-ink' : 'border-transparent text-stone-500 hover:text-ink'"
                @click="tab = t.key"
              >
                {{ t.label }}
              </button>
            </div>

            <!-- Style: the plot's flower and ground -->
            <div v-if="tab === 'style'" class="space-y-4">
              <div>
                <p class="gp-label mb-2">Flower</p>
                <div class="grid grid-cols-3 gap-2">
                  <button
                    v-for="f in FLOWER_SPECIES"
                    :key="f.key"
                    class="style-card"
                    :class="style.flower === f.key ? 'style-card--on' : ''"
                    :aria-pressed="style.flower === f.key"
                    @click="setStyle({ flower: f.key })"
                  >
                    <PlantPreview :flower="f.key" :color="language.color" :stage="previewStage" :scale="1.5" />
                    <span class="text-xs font-semibold">{{ f.name }}</span>
                  </button>
                </div>
              </div>
              <div>
                <p class="gp-label mb-2">Ground</p>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    v-for="g in GROUND_THEMES"
                    :key="g.key"
                    class="style-card !p-1"
                    :class="style.ground === g.key ? 'style-card--on' : ''"
                    :aria-pressed="style.ground === g.key"
                    @click="setStyle({ ground: g.key })"
                  >
                    <PlotView :scene="groundScene(g.key)" :aria-label="`${g.name} ground`" />
                    <span class="text-xs font-semibold pb-1">{{ g.name }}</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Tray -->
            <div v-else-if="tab === 'tray'">
              <p v-if="!trayGroups.length" class="text-sm text-stone-500">
                Your tray is empty. Earn seeds by practising, then pick something from the shop.
              </p>
              <div v-else class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                <div v-for="g in trayGroups" :key="g.key" class="shrink-0 w-24 flex flex-col gap-1">
                  <button
                    class="tray-card"
                    :class="pendingKey === g.key ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-stone-400'"
                    :aria-pressed="pendingKey === g.key"
                    @click="pickFromTray(g)"
                  >
                    <div class="h-16 flex items-end justify-center"><ItemSprite :item-key="g.key" :scale="2" /></div>
                    <span class="text-xs text-stone-600 truncate w-full text-center">{{ titleFor(g.key) }}</span>
                    <span v-if="g.ids.length > 1" class="absolute top-1 right-1.5 text-[11px] text-stone-500 tabular-nums">×{{ g.ids.length }}</span>
                  </button>
                  <button
                    v-if="g.refundableIds.length"
                    class="return-btn"
                    :disabled="returning === g.key"
                    :aria-label="`Return one ${titleFor(g.key).toLowerCase()} for ${priceFor(g.key)} seeds`"
                    @click="refundOne(g)"
                  >
                    {{ returning === g.key ? 'Returning…' : `Return · +${priceFor(g.key)}` }}
                  </button>
                </div>
              </div>
              <p v-if="trayGroups.some((g) => g.refundableIds.length)" class="mt-2 text-xs text-stone-500">
                Changed your mind? Anything you haven’t placed yet goes back for its full price.
              </p>
            </div>

            <!-- Shop -->
            <div v-else>
              <p v-if="balanceNote(gp.state.value.balance)" class="mb-3 text-sm text-stone-600">
                {{ balanceNote(gp.state.value.balance) }}
              </p>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div v-for="entry in shopEntries" :key="entry.key" class="shop-card relative" :class="{ 'opacity-60': entry.state === 'locked' }">
                  <span v-if="entry.isNew" class="new-tag">New</span>
                  <div class="h-16 flex items-end justify-center"><ItemSprite :item-key="entry.key" :scale="2" /></div>
                  <span class="text-sm text-stone-800 font-medium truncate">{{ entry.name }}</span>

                  <template v-if="entry.state === 'gift'">
                    <span class="text-xs text-stone-500 leading-snug">{{ entry.giftText }}</span>
                    <span class="text-xs font-medium" :class="entry.owned ? 'text-garden-600' : 'text-stone-400'">
                      {{ entry.owned ? 'Received' : 'Not yet' }}
                    </span>
                  </template>
                  <template v-else-if="entry.state === 'locked'">
                    <span class="text-xs text-stone-500 leading-snug flex items-start gap-1"><Lock :size="11" class="mt-0.5 shrink-0" /> {{ entry.unlock.label }}</span>
                    <div class="h-1 bg-stone-200 overflow-hidden">
                      <div class="h-full bg-stone-500" :style="{ width: `${Math.max(4, entry.unlock.fraction * 100)}%` }"></div>
                    </div>
                  </template>
                  <button
                    v-else
                    class="buy-btn"
                    :disabled="entry.state === 'short' || buying === entry.key"
                    @click="buy(entry.key)"
                  >
                    <span>{{ buying === entry.key ? 'Buying…' : 'Buy' }}</span>
                    <span class="opacity-60" aria-hidden="true">·</span>
                    <Sprout :size="12" />
                    <span class="tabular-nums">{{ entry.price }}</span>
                    <span class="sr-only">seeds</span>
                  </button>
                </div>
              </div>
            </div>

            <p class="mt-4 text-xs text-stone-400 leading-relaxed">
              Seeds grow from showing up: 10 for each day you practise, plus 2 for every 15 minutes in a language
              (up to 8 a day each). Finished books, word reviews and hitting your weekly goal add more.
            </p>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
// Arrange one language's plot: tap a tray item, then a cell to place it;
// tap a placed item to move / flip / send it back to the tray. A shop tab
// spends seeds on catalog items (unlock + price are enforced server-side by
// buy_garden_item; this only mirrors them for display).
import { ref, computed, watch } from 'vue'
import { X, Sprout, Move, FlipHorizontal, Undo2, Lock } from 'lucide-vue-next'
import PlotView from './PlotView.vue'
import ItemSprite from './ItemSprite.vue'
import { buildPlotScene, PLOT, plotStyleFor } from '../../lib/plotScene.js'
import { FLOWER_SPECIES, GROUND_THEMES } from '../../lib/plotArt.js'
import PlantPreview from './PlantPreview.vue'
import {
  canPlace, itemAt, isPlantCell, trayItems, unlockStatus, shopState, giftLabel,
  isRefundable, isNewItem, formatSeeds, balanceNote,
} from '../../lib/gardenEconomy.js'
import { useGardenPlots } from '../../composables/useGardenPlots.js'

const props = defineProps({
  visible: { type: Boolean, default: false },
  language: { type: Object, default: null },
  entries: { type: Array, default: () => [] },
  streak: { type: Number, default: 0 },
})
const emit = defineEmits(['close', 'update-style'])

const gp = useGardenPlots()

const name = computed(() => {
  const alias = typeof props.language?.nickname === 'string' ? props.language.nickname.trim() : ''
  return alias || props.language?.name || ''
})

// idle → (tap tray item) placing → (tap cell) idle
// idle → (tap placed item) selected → Move → moving → (tap cell) idle
const mode = ref('idle')
const pendingKey = ref(null)
const selectedId = ref(null)
const tab = ref('style')
const buying = ref(null)
const returning = ref(null)

function reset() {
  mode.value = 'idle'
  pendingKey.value = null
  selectedId.value = null
}

watch(() => props.visible, (v) => {
  if (v) {
    reset()
    tab.value = 'style'
    gp.afterEarning() // balance may have moved (reviews, books) since load
  }
})

function close() {
  reset()
  emit('close')
}

const scene = computed(() => buildPlotScene({
  language: props.language,
  entries: props.entries,
  items: gp.items.value,
  now: new Date(),
  streak: props.streak,
}))

// -- Style ---------------------------------------------------------------------
const style = computed(() => plotStyleFor(props.language))
// Show flowers at the stage this plot has reached (at least a bloom, so the
// species is recognisable).
const previewStage = computed(() => {
  const st = scene.value.plant?.stage
  return st === 'flourish' ? 'flourish' : 'bloom'
})
function setStyle(patch) {
  emit('update-style', { id: props.language.id, plot_style: { ...style.value, ...patch } })
}
function groundScene(ground) {
  return buildPlotScene({
    language: { ...props.language, plot_style: { ...style.value, ground } },
    entries: props.entries,
    items: [],
    now: new Date(),
  })
}

const cells = computed(() => {
  const out = []
  for (let y = 0; y < PLOT.rows; y++) for (let x = 0; x < PLOT.cols; x++) out.push({ x, y })
  return out
})

const selected = computed(() => gp.items.value.find((i) => i.id === selectedId.value) || null)
const langId = computed(() => props.language?.id)

const titleFor = (key) => gp.catalogByKey.value[key]?.name || key

const placingKey = computed(() => (mode.value === 'placing' ? pendingKey.value : mode.value === 'moving' ? selected.value?.itemKey : null))

function validTarget(cell) {
  if (!placingKey.value) return false
  return canPlace(gp.items.value, {
    languageId: langId.value,
    itemKey: placingKey.value,
    itemId: mode.value === 'moving' ? selectedId.value : null,
    x: cell.x,
    y: cell.y,
  })
}

function cellClass(cell) {
  if (placingKey.value) return validTarget(cell) ? 'plot-cell--open' : 'plot-cell--blocked'
  return 'plot-cell--idle'
}

function cellLabel(cell) {
  const it = itemAt(gp.items.value, langId.value, cell.x, cell.y)
  const where = `row ${cell.y + 1}, column ${cell.x + 1}`
  if (isPlantCell(cell.x, cell.y)) return `${name.value} plant, ${where}`
  if (it) return `${titleFor(it.itemKey)}, ${where}`
  return placingKey.value ? `Place here, ${where}` : `Empty, ${where}`
}

const hint = computed(() => {
  if (mode.value === 'placing') return `Tap a highlighted spot for the ${titleFor(pendingKey.value).toLowerCase()}.`
  if (mode.value === 'moving') return `Tap where the ${titleFor(selected.value?.itemKey).toLowerCase()} should go.`
  return trayItems(gp.items.value).length
    ? 'Pick something from your tray, then tap a spot in the plot.'
    : 'Tap a decoration to move it.'
})

async function onCell(cell) {
  if (mode.value === 'placing' || mode.value === 'moving') {
    if (!validTarget(cell)) return
    const id = mode.value === 'placing'
      ? trayPick(pendingKey.value)
      : selectedId.value
    reset()
    if (id) await gp.place(id, langId.value, cell.x, cell.y)
    return
  }
  const it = itemAt(gp.items.value, langId.value, cell.x, cell.y)
  if (it) {
    selectedId.value = it.id
    mode.value = 'selected'
  } else {
    reset()
  }
}

// Place a copy that has been in a plot before when there is one, so a
// never-placed copy keeps its full-price return.
function trayPick(key) {
  const copies = trayItems(gp.items.value).filter((i) => i.itemKey === key)
  return (copies.find((i) => !isRefundable(i)) || copies[0])?.id
}

function pickFromTray(group) {
  if (pendingKey.value === group.key) return reset()
  selectedId.value = null
  pendingKey.value = group.key
  mode.value = 'placing'
}

function toTray(id) {
  reset()
  gp.stash(id)
}

// Tray grouped by item type so 3 fences read as one card ×3.
const trayGroups = computed(() => {
  const groups = new Map()
  for (const it of trayItems(gp.items.value)) {
    if (!groups.has(it.itemKey)) groups.set(it.itemKey, { key: it.itemKey, ids: [], refundableIds: [] })
    const g = groups.get(it.itemKey)
    g.ids.push(it.id)
    if (isRefundable(it)) g.refundableIds.push(it.id)
  }
  return [...groups.values()]
})

// Tray and Shop need the seeds economy (garden_plots migration). Style only
// needs languages.plot_style, so it's always offered.
const tabs = computed(() => gp.available.value
  ? [
      { key: 'style', label: 'Style' },
      { key: 'tray', label: `Tray${trayItems(gp.items.value).length ? ` · ${trayItems(gp.items.value).length}` : ''}` },
      { key: 'shop', label: 'Shop' },
    ]
  : [{ key: 'style', label: 'Style' }])

const priceFor = (key) => gp.catalogByKey.value[key]?.price ?? 0

// Return the newest never-placed copy, so older ones stay put.
async function refundOne(group) {
  const id = group.refundableIds[group.refundableIds.length - 1]
  if (!id) return
  if (pendingKey.value === group.key) reset()
  returning.value = group.key
  await gp.refund(id)
  returning.value = null
}

const ownedKeys = computed(() => new Set(gp.items.value.map((i) => i.itemKey)))

const shopEntries = computed(() => gp.catalog.value.map((entry) => ({
  ...entry,
  state: shopState(entry, gp.state.value, gp.state.value.balance),
  unlock: unlockStatus(entry, gp.state.value),
  giftText: giftLabel(entry.giftOn),
  owned: ownedKeys.value.has(entry.key),
  isNew: isNewItem(entry),
})))

async function buy(key) {
  buying.value = key
  const item = await gp.buy(key)
  buying.value = null
  if (item) {
    tab.value = 'tray'
    pendingKey.value = key
    mode.value = 'placing'
  }
}
</script>

<style scoped>
.seed-pill {
  @apply inline-flex items-center gap-1 border border-gold-deep text-gold-deep px-2 py-0.5 font-mono text-xs uppercase;
  letter-spacing: 0.06em;
}
.plot-cell {
  @apply relative outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white;
}
.plot-cell--idle {
  @apply hover:bg-white/15;
}
.plot-cell--open {
  @apply bg-white/25 ring-1 ring-inset ring-white/70 hover:bg-white/45;
}
.plot-cell--blocked {
  @apply cursor-not-allowed;
}
.editor-btn {
  @apply inline-flex items-center gap-1 rounded-lg border border-ink/40 px-2.5 py-1.5 text-xs font-semibold text-ink
    hover:border-ink hover:bg-cover/5 transition-colors whitespace-nowrap;
}
.style-card {
  @apply flex flex-col items-center justify-end gap-1 rounded-lg border border-line bg-white/60 px-2 pt-2 pb-1.5 text-ink
    transition-colors hover:border-stone-400;
}
.style-card--on {
  @apply border-ink ring-1 ring-ink bg-white;
}
.tray-card {
  @apply relative w-full flex flex-col items-center gap-1 rounded-lg border bg-white/60 px-2 pt-2 pb-1.5 transition-colors;
}
.return-btn {
  @apply rounded-lg border border-line px-1 py-1 font-mono text-[11px] uppercase text-stone-600 tabular-nums
    hover:border-ink hover:text-ink transition-colors disabled:opacity-60;
  letter-spacing: 0.04em;
}
.new-tag {
  @apply absolute top-1.5 right-1.5 border border-gold-deep px-1 font-mono text-[10px] uppercase leading-4 text-gold-deep;
  letter-spacing: 0.06em;
}
.shop-card {
  @apply flex flex-col gap-1.5 rounded-lg border border-line bg-white/60 p-2.5;
}
.buy-btn {
  @apply mt-auto inline-flex items-center justify-center gap-1 rounded-lg bg-cover text-gold-soft font-mono text-xs uppercase py-1.5
    hover:bg-garden-800 transition-colors disabled:bg-stone-200 disabled:text-stone-500 disabled:cursor-not-allowed;
  letter-spacing: 0.06em;
}
</style>
