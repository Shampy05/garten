import { ref, computed, watch } from 'vue'
import { supabase } from '../lib/supabase.js'
import { useAuth } from './useAuth.js'
import { useToast } from './useToast.js'
import { buyErrorMessage, refundErrorMessage } from '../lib/gardenEconomy.js'

// Garden plots state: the decoration catalog, the items this gardener owns
// (placed or in the tray), and their seed balance + unlock progress.
// Module-level singleton like useVocab, loaded on the userId watch.
//
// Not cached in localStorage: the balance changes server-side (triggers on
// entries / reading_records / vocab_words), so a stale cached balance would
// mislead. Three small reads per session.
//
// `available` stays false if the garden_plots migration hasn't been applied
// (tables/RPCs missing): the plot still renders, but seeds and the editor
// are hidden instead of erroring.

const catalog = ref([])
const items = ref([])
const state = ref({ balance: 0, days_practiced: 0, max_lang_hours: 0, books_finished: 0, words_reviewed: 0 })
const loaded = ref(false)
const available = ref(false)
let initialized = false

const catalogToCamel = (r) => ({
  key: r.key,
  name: r.name,
  category: r.category,
  price: r.price,
  unlockKind: r.unlock_kind,
  unlockValue: r.unlock_value,
  footprintW: r.footprint_w,
  giftOn: r.gift_on,
  sort: r.sort,
  addedAt: r.added_at ?? null,
})

const itemToCamel = (r) => ({
  id: r.id,
  itemKey: r.item_key,
  languageId: r.language_id,
  x: r.x,
  y: r.y,
  flipped: !!r.flipped,
  source: r.source,
  createdAt: r.created_at,
  firstPlacedAt: r.first_placed_at ?? null,
})

export function useGardenPlots() {
  const { userId } = useAuth()
  const toast = useToast()

  async function refreshState() {
    const { data, error } = await supabase.rpc('garden_state')
    if (error || !data) return null
    const before = state.value.balance
    state.value = { ...state.value, ...data }
    return data.balance - before
  }

  async function load() {
    if (!userId.value) {
      catalog.value = []
      items.value = []
      loaded.value = false
      available.value = false
      return
    }
    const [cat, own, st] = await Promise.all([
      supabase.from('garden_catalog').select('*').order('sort'),
      supabase.from('garden_items').select('*').eq('user_id', userId.value).order('created_at'),
      supabase.rpc('garden_state'),
    ])
    if (cat.error || own.error || st.error) {
      available.value = false
      loaded.value = true
      return
    }
    catalog.value = cat.data.map(catalogToCamel)
    items.value = own.data.map(itemToCamel)
    state.value = { ...state.value, ...st.data }
    available.value = true
    loaded.value = true
  }

  if (!initialized) {
    initialized = true
    watch(userId, load, { immediate: true })
  }

  // Re-read the balance after something that may have earned seeds, and
  // reload items too, since a milestone gift may have landed in the tray.
  // Returns the balance delta (null if unknown).
  async function afterEarning() {
    if (!available.value) return null
    const delta = await refreshState()
    const { data } = await supabase.from('garden_items').select('*').eq('user_id', userId.value).order('created_at')
    const giftsBefore = items.value.length
    if (data) items.value = data.map(itemToCamel)
    return { delta, newItems: Math.max(0, items.value.length - giftsBefore) }
  }

  async function buy(key) {
    const { data, error } = await supabase.rpc('buy_garden_item', { p_key: key })
    if (error || !data) {
      toast.error(buyErrorMessage(error?.message))
      return null
    }
    const item = itemToCamel(data)
    items.value = [...items.value, item]
    await refreshState()
    return item
  }

  // Return a never-placed shop item for its full price (server checks it).
  async function refund(id) {
    const { data, error } = await supabase.rpc('refund_garden_item', { p_item: id })
    if (error) {
      toast.error(refundErrorMessage(error.message))
      return null
    }
    items.value = items.value.filter((it) => it.id !== id)
    await refreshState()
    return data
  }

  // Seeds that deleting this language would remove (for the delete dialog);
  // null when unknown.
  async function seedsFromLanguage(languageId) {
    if (!available.value) return null
    const { data, error } = await supabase.rpc('seeds_from_language', { p_lang: languageId })
    return error ? null : data
  }

  // Optimistic placement update with rollback.
  async function patch(id, fields) {
    const idx = items.value.findIndex((it) => it.id === id)
    if (idx < 0) return
    const prev = items.value[idx]
    const next = { ...prev, ...fields }
    // Mirrors the server trigger: once placed, never refundable.
    if (next.languageId && !next.firstPlacedAt) next.firstPlacedAt = new Date().toISOString()
    items.value = items.value.map((it) => (it.id === id ? next : it))
    const { error } = await supabase
      .from('garden_items')
      .update({ language_id: next.languageId, x: next.x, y: next.y, flipped: next.flipped })
      .eq('id', id)
      .eq('user_id', userId.value)
    if (error) {
      items.value = items.value.map((it) => (it.id === id ? prev : it))
      toast.error('Could not move that — try again.')
    }
  }

  const place = (id, languageId, x, y) => patch(id, { languageId, x, y })
  const stash = (id) => patch(id, { languageId: null, x: null, y: null })
  const flip = (id) => {
    const it = items.value.find((i) => i.id === id)
    if (it) return patch(id, { flipped: !it.flipped })
  }

  const catalogByKey = computed(() => Object.fromEntries(catalog.value.map((c) => [c.key, c])))

  return {
    catalog,
    catalogByKey,
    items,
    state,
    loaded,
    available,
    reload: load,
    afterEarning,
    buy,
    refund,
    seedsFromLanguage,
    place,
    stash,
    flip,
  }
}
