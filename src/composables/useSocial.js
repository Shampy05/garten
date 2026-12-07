import { ref, computed, watch } from 'vue'
import { supabase } from '../lib/supabase.js'
import { useToast } from './useToast.js'
import { useAuth } from './useAuth.js'

// Social data layer for the Garden Circle. Owns every Supabase call for the
// social features and exposes reactive state + actions. Created once in App.vue
// and shared with the social components via provide('social', ...).
//
// State lives in the composable (not the components), so it survives the
// SocialView being unmounted when you toggle back to your own garden.
//
// Dec 2026: the celebration feed, likes and weekly commitments were removed
// from the client (soft removal: their tables, RPCs and triggers are left in
// the DB). What remains: friendships/requests, the circle leaderboard, friends'
// books, and read-only friend gardens.
export function useSocial() {
  const { userId } = useAuth()
  const toast = useToast()

  const profile = ref(null)
  const profileLoaded = ref(false)
  const friends = ref([])
  const incomingRequests = ref([])
  const outgoingRequests = ref([])

  const leaderboard = ref([])
  const leaderboardWindow = ref('week')
  // Per-gardener language + activity texture for the leaderboard, keyed by
  // user_id, for the active leaderboard window. { languages[], activities[], total }.
  const circleBreakdown = ref({})
  const circleWeekMinutes = ref(0)
  // Friends' currently-reading + read books, keyed by friend_id. Fed by the
  // SECURITY DEFINER circle_books() RPC so raw books/reading_records rows
  // never cross the RLS boundary.
  const circleBooks = ref({})

  const hasProfile = computed(() => !!profile.value)

  async function loadProfile() {
    if (!userId.value) {
      profile.value = null
      profileLoaded.value = true
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId.value)
      .maybeSingle()
    // A missing table or network error degrades to "no profile yet" — the
    // user simply sees the opt-in gate rather than a broken screen.
    profile.value = error ? null : (data || null)
    profileLoaded.value = true
  }

  async function loadFriends() {
    if (!profile.value) return
    const { data, error } = await supabase.rpc('friends_overview')
    if (error) {
      toast.error('Could not load your garden circle.')
      return
    }
    friends.value = data || []
  }

  async function loadRequests() {
    if (!profile.value) return
    const { data, error } = await supabase
      .from('friendships')
      .select(
        'id, requester_id, addressee_id, status, created_at, ' +
        // Pull avatar_variant on the embedded profile so the pending-requests
        // inbox renders the requester's actual bloom colour instead of the
        // id-hashed default. Without this the inbox and the circle card
        // (which gets the variant from circle_leaderboard) could disagree.
        'requester:profiles!friendships_requester_id_fkey(id, username, display_name, avatar_variant), ' +
        'addressee:profiles!friendships_addressee_id_fkey(id, username, display_name, avatar_variant)'
      )
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
    if (error) return
    const me = userId.value
    incomingRequests.value = (data || []).filter((r) => r.addressee_id === me)
    outgoingRequests.value = (data || []).filter((r) => r.requester_id === me)
  }

  // ---------------------------------------------------------------------------
  // Leaderboard
  // ---------------------------------------------------------------------------

  async function loadLeaderboard(window = leaderboardWindow.value) {
    if (!profile.value) return
    leaderboardWindow.value = window
    const { data, error } = await supabase.rpc('circle_leaderboard', { p_window: window })
    if (error) {
      leaderboard.value = []
      return
    }
    leaderboard.value = (data || []).map((row, index) => ({
      ...row,
      rank: index + 1,
      isSelf: row.user_id === userId.value
    }))
    // Snapshot the whole-circle weekly total for the hero pulse, so it stays
    // stable even when the user toggles the leaderboard to month / all-time.
    if (window === 'week') {
      circleWeekMinutes.value = leaderboard.value.reduce((s, r) => s + (Number(r.minutes) || 0), 0)
    }
    // Texture rides the same window as the leaderboard, so toggling the window
    // reloads both in step.
    await loadCircleBreakdown(window)
  }

  // Pivot the flat (user, language, activity, minutes) rows into a per-gardener
  // map the leaderboard can render as a language-mix ribbon + activity legend.
  async function loadCircleBreakdown(window = leaderboardWindow.value) {
    if (!profile.value) return
    const { data, error } = await supabase.rpc('circle_breakdown', { p_window: window })
    if (error) {
      circleBreakdown.value = {}
      return
    }
    const map = {}
    for (const r of data || []) {
      const u = map[r.user_id] || (map[r.user_id] = { total: 0, _lang: {}, _act: {} })
      const mins = Number(r.minutes) || 0
      u.total += mins
      if (!u._lang[r.language_name]) {
        u._lang[r.language_name] = { name: r.language_name, color: r.language_color, minutes: 0 }
      }
      u._lang[r.language_name].minutes += mins
      u._act[r.activity_type] = (u._act[r.activity_type] || 0) + mins
    }
    const next = {}
    for (const [uid, u] of Object.entries(map)) {
      next[uid] = {
        total: u.total,
        languages: Object.values(u._lang).sort((a, b) => b.minutes - a.minutes),
        activities: Object.entries(u._act)
          .map(([type, minutes]) => ({ type, minutes }))
          .sort((a, b) => b.minutes - a.minutes)
      }
    }
    circleBreakdown.value = next
  }

  async function loadCircleBooks() {
    if (!profile.value) {
      circleBooks.value = {}
      return
    }
    const { data, error } = await supabase.rpc('circle_books')
    if (error) {
      circleBooks.value = {}
      return
    }
    const map = {}
    for (const row of data || []) {
      const fid = row.friend_id
      if (!map[fid]) map[fid] = []
      map[fid].push({
        bookId: row.book_id,
        externalId: row.external_id,
        title: row.title,
        author: row.author,
        coverUrl: row.cover_url,
        languageCode: row.language_code,
        status: row.status,
        currentPage: row.current_page,
        totalPages: row.total_pages,
        rating: row.rating,
        difficulty: row.difficulty,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
      })
    }
    circleBooks.value = map
  }

  // ---------------------------------------------------------------------------
  // Friend garden (read-only plots)
  // ---------------------------------------------------------------------------

  // One RPC on demand, when a friend's profile opens. Not cached: it's cheap
  // and a friend's garden should look current. Returns null on any error
  // (including the migration not being applied) so the section just hides.
  // Shapes match what buildPlotScene expects: languages carry `plot_style`,
  // items carry `itemKey` / `languageId`.
  async function fetchFriendGarden(friendId) {
    if (!profile.value || !friendId) return null
    const { data, error } = await supabase.rpc('friend_garden', { p_friend: friendId })
    if (error || !data) return null
    return {
      languages: (data.languages || []).map((l) => ({
        id: l.id,
        name: l.name,
        color: l.color,
        plot_style: l.plot_style || null,
        stats: {
          hours: Number(l.logged_hours) || 0,
          recentHours: Number(l.recent_hours) || 0,
          lastWatered: l.last_watered || null,
        },
      })),
      items: (data.items || []).map((it) => ({
        id: it.id,
        itemKey: it.item_key,
        languageId: it.language_id,
        x: it.x,
        y: it.y,
        flipped: !!it.flipped,
      })),
      // { code, count }[] (migration 20261211000000; absent before it).
      booksFinished: (data.books_finished || []).map((b) => ({ code: b.code, count: Number(b.count) || 0 })),
    }
  }

  async function refresh() {
    await loadProfile()
    if (profile.value) {
      await Promise.all([
        loadFriends(),
        loadRequests(),
        loadLeaderboard(),
        loadCircleBooks()
      ])
    }
  }

  async function createProfile(username, displayName) {
    if (!userId.value) return { error: 'You need to be signed in.' }
    const uname = (username || '').trim().toLowerCase()
    const dname = (displayName || '').trim() || uname
    const { data, error } = await supabase
      .from('profiles')
      .insert({ id: userId.value, username: uname, display_name: dname })
      .select()
      .single()
    if (error) {
      if (error.code === '23505') return { error: 'That username is already growing here.' }
      if (error.code === '23514') {
        return { error: 'Usernames are 3–20 characters: lowercase letters, numbers, or underscores.' }
      }
      return { error: 'Could not plant your profile. Please try again.' }
    }
    profile.value = data
    await Promise.all([loadFriends(), loadRequests(), loadLeaderboard()])
    return { data }
  }

  async function updateProfile(updates) {
    if (!profile.value) return
    const { data, error } = await supabase
      .from('profiles')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', userId.value)
      .select()
      .single()
    if (error) {
      toast.error('Could not update your profile.')
      return
    }
    profile.value = data
  }

  function toggleDiscoverable() {
    if (!profile.value) return
    updateProfile({ discoverable: !profile.value.discoverable })
  }

  // Read a single gardener's opt-in personalization (bio + chosen bloom +
  // garden name). RLS on `profiles` limits this to yourself and accepted
  // friends, so it's safe to call when opening a friend's profile. One cheap
  // row read, on demand only.
  async function fetchProfileExtras(profileId) {
    if (!profileId) return null
    const { data, error } = await supabase
      .from('profiles')
      .select('bio, avatar_variant, garden_name')
      .eq('id', profileId)
      .maybeSingle()
    if (error) return null
    return data || null
  }

  async function searchUsers(q) {
    const query = (q || '').trim()
    if (query.length < 2) return []
    const { data, error } = await supabase.rpc('search_users', { q: query })
    if (error) return []
    return data || []
  }

  async function sendRequest(addresseeId) {
    if (!profile.value) return
    const { error } = await supabase
      .from('friendships')
      .insert({ requester_id: userId.value, addressee_id: addresseeId, status: 'pending' })
    if (error) {
      if (error.code === '23505') {
        toast.error('You already have a connection with them.')
      } else {
        toast.error('Could not send the request.')
      }
      return
    }
    toast.success('Request sent.')
    await loadRequests()
  }

  async function acceptRequest(id) {
    const { error } = await supabase
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) {
      toast.error('Could not accept the request.')
      return
    }
    toast.success('You are growing together now.')
    await Promise.all([loadFriends(), loadRequests(), loadLeaderboard()])
  }

  // Used for declining an incoming request, cancelling an outgoing one, and
  // unfriending — all of which are just "remove the friendship row".
  async function removeFriendship(id) {
    const { error } = await supabase.from('friendships').delete().eq('id', id)
    if (error) {
      toast.error('Could not complete that.')
      return
    }
    await Promise.all([loadFriends(), loadRequests(), loadLeaderboard()])
  }

  // Reset (but don't auto-fetch) on auth change. SocialView triggers the first
  // fetch when it mounts, so solo users never pay for social queries.
  watch(userId, () => {
    profile.value = null
    profileLoaded.value = false
    friends.value = []
    incomingRequests.value = []
    outgoingRequests.value = []
    leaderboard.value = []
    leaderboardWindow.value = 'week'
    circleBreakdown.value = {}
    circleWeekMinutes.value = 0
    circleBooks.value = {}
  })

  return {
    profile,
    profileLoaded,
    hasProfile,
    friends,
    incomingRequests,
    outgoingRequests,
    leaderboard,
    leaderboardWindow,
    circleBreakdown,
    circleWeekMinutes,
    circleBooks,
    refresh,
    loadProfile,
    loadFriends,
    loadRequests,
    createProfile,
    updateProfile,
    fetchProfileExtras,
    fetchFriendGarden,
    toggleDiscoverable,
    searchUsers,
    sendRequest,
    acceptRequest,
    removeFriendship,
    loadLeaderboard,
    loadCircleBreakdown,
    loadCircleBooks
  }
}
