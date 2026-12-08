<template>
  <div v-if="authLoading" class="min-h-screen flex items-center justify-center">
    <div class="text-center animate-fade-up">
      <SproutIcon class="w-12 h-12 mx-auto mb-4 animate-sway" />
      <p class="text-sm text-stone-500">Tending your garden…</p>
    </div>
  </div>
  <AuthScreen v-else-if="!user" />
  <LanguageSetup
    v-else-if="setupActive"
    :languages="data.languages"
    @add-language="addLanguage"
    @done="finishSetup"
  />
  <div v-else class="min-h-screen">
    <div v-if="!loaded" class="flex items-center justify-center min-h-screen">
      <div class="text-center animate-fade-up">
        <div v-if="!loadError">
          <SproutIcon class="w-12 h-12 mx-auto mb-4 animate-sway" />
          <p class="text-sm text-stone-500">Tending your garden…</p>
        </div>
        <div v-else class="gp-card gp-pad max-w-xs">
          <SproutIcon class="w-10 h-10 mx-auto mb-3 opacity-60" />
          <p class="text-stone-600 mb-4 text-sm">We couldn't reach your garden.</p>
          <button
            @click="retryLoad"
            class="gp-btn-primary px-5 py-2.5 text-sm"
          >
            Try again
          </button>
        </div>
      </div>
    </div>
    <template v-else>
      <!-- Cover band: the booklet's forest-green cover — gold mark, seed
           balance, account menu, and the four top-level sections as tabs. -->
      <header class="bg-cover text-[#efe6cf] pt-[env(safe-area-inset-top)]">
        <div class="max-w-6xl mx-auto px-4 pt-4">
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <h1 class="pp-mark">Garten</h1>
              <!-- Garden name replaces the tagline when set (editable in
                   GardenerProfile). -->
              <p class="hidden sm:block text-xs text-[#b9c4b4] truncate mt-0.5">{{ gardenName || 'Where your language learning grows.' }}</p>
            </div>
            <div class="flex items-center gap-2.5 flex-shrink-0">
              <span
                v-if="gardenPlots.available.value"
                class="font-mono text-[12px] text-gold border border-gold px-2 py-0.5 tabular-nums uppercase tracking-[0.06em]"
                title="Seeds to spend on your plots"
              >{{ formatSeeds(gardenPlots.state.value.balance) }} seeds</span>
                <!-- Account menu: identity + the chrome that used to crowd the header -->
                <div class="relative flex-shrink-0" ref="userMenuRef">
                  <button
                    @click="userMenuOpen = !userMenuOpen"
                    class="relative flex items-center gap-1 rounded-full p-0.5 pr-1.5 border border-cover-rule hover:border-gold transition-colors"
                    :title="userEmail"
                    aria-label="Account menu"
                  >
                    <BloomAvatar :seed="user?.id" :hours="totalLoggedHours" :variant="social.profile.value?.avatar_variant ?? null" :size="28" />
                    <ChevronDown :size="14" class="text-[#b9c4b4] transition-transform" :class="{ 'rotate-180': userMenuOpen }" />
                  </button>

                  <Transition
                    enter-active-class="transition duration-150 ease-out"
                    enter-from-class="opacity-0 -translate-y-1 scale-95"
                    enter-to-class="opacity-100 translate-y-0 scale-100"
                    leave-active-class="transition duration-100 ease-in"
                    leave-from-class="opacity-100 scale-100"
                    leave-to-class="opacity-0 scale-95"
                  >
                    <div
                      v-if="userMenuOpen"
                      class="absolute right-0 mt-2 w-56 gp-card shadow-lg p-1.5 z-40 origin-top-right text-ink"
                    >
                      <div class="px-2.5 py-1.5">
                        <div class="text-[10px] uppercase tracking-wider text-stone-400">Signed in as</div>
                        <div class="text-sm font-medium text-stone-700 truncate">{{ userEmail }}</div>
                      </div>
                      <div class="h-px bg-line my-1"></div>
                      <button @click="openProfile" class="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                        <User :size="16" class="text-stone-400" />
                        My profile
                      </button>
                      <button @click="openLangManager" class="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm text-stone-700 hover:bg-stone-50 transition-colors">
                        <Settings :size="16" class="text-stone-400" />
                        Manage languages
                      </button>
                      <div class="h-px bg-line my-1"></div>
                      <button @click="signOutFromMenu" class="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm text-stone-500 hover:bg-stone-50 hover:text-stone-700 transition-colors">
                        <LogOut :size="16" class="text-stone-400" />
                        Sign out
                      </button>
                    </div>
                  </Transition>
                </div>
            </div>
          </div>
          <nav class="flex mt-3 border-t border-cover-rule -mx-1" aria-label="Sections">
            <button
              v-for="tab in NAV_TABS"
              :key="tab.key"
              @click="navView = tab.key"
              class="relative flex-1 px-1 pt-2.5 pb-3 text-[13px] font-semibold tracking-[0.02em] whitespace-nowrap transition-colors"
              :class="navView === tab.key ? 'text-white shadow-[inset_0_-3px_0_#d8b65c]' : 'text-[#b9c4b4] hover:text-white'"
              :aria-current="navView === tab.key ? 'page' : undefined"
            >
              {{ tab.label }}
              <!-- Words due for review / pending friend requests wait inside -->
              <span
                v-if="navView !== tab.key && ((tab.key === 'words' && vocab.dueCount.value > 0) || (tab.key === 'friends' && social.incomingRequests.value.length > 0))"
                class="absolute top-2 ml-0.5 w-1.5 h-1.5 rounded-full bg-gold"
              ><span class="sr-only">(new)</span></span>
            </button>
          </nav>
        </div>
      </header>

    <div class="max-w-6xl mx-auto px-4 pt-5 pb-28">
      <template v-if="navView === 'garden'">
      <!-- The passport page: this language's plot as the visa photo, the
           figures beneath it, today's seed, and the log CTA. Flat on the page
           (no card) so it reads as one spread. Plots are one pixel-art plot
           per language (src/lib/plotScene.js + components/garden/). -->
      <section class="mb-8 animate-grow-in lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-10 lg:items-start" aria-label="Today">
        <div class="min-w-0">
        <PlotCarousel
          v-if="gardenSceneOpen"
          :languages="languagesByRecent"
          :entries="data.entries"
          :streak="todayStreak"
          :items="gardenPlots.items.value"
          :seeds="gardenPlots.available.value ? gardenPlots.state.value.balance : null"
          :words-reviewed-today="wordsReviewedToday"
          :books-finished="booksFinishedByLanguage"
          ref="plotCarousel"
          @collapse="gardenSceneOpen = false"
          @arrange="(id) => { arrangeLanguageId = id }"
        />
        <button
          v-else
          @click="gardenSceneOpen = true"
          class="w-full border border-dashed border-stone-400 px-4 py-2.5 flex items-center justify-center gap-2 text-sm font-semibold text-muted hover:text-ink hover:border-ink transition-colors"
        >
          <Sprout :size="14" />
          Show your garden
        </button>
        <PlotEditor
          :visible="!!arrangeLanguage"
          :language="arrangeLanguage"
          :entries="data.entries"
          :streak="todayStreak"
          @close="arrangeLanguageId = null"
          @update-style="updateLanguage"
        />
        </div>

        <div class="min-w-0">
        <!-- Figures: streak · today · this week -->
        <div class="grid grid-cols-3 gap-3 mt-4 lg:mt-0">
          <div class="pp-cell">
            <div class="pp-num tabular-nums" :class="todayStreak > 0 ? '' : 'text-stone-400'">{{ todayStreak }}</div>
            <div class="gp-label mt-1">Day streak</div>
          </div>
          <div class="pp-cell">
            <div class="pp-num tabular-nums" :class="todayMinutes > 0 ? '' : 'text-stone-400'">{{ todayMinutes > 0 ? fmtMinutes(todayMinutes) : '0m' }}</div>
            <div class="gp-label mt-1">Tended today</div>
          </div>
          <div class="pp-cell">
            <div class="flex items-start justify-between gap-1">
              <div class="pp-num tabular-nums">{{ (weekMinutes / 60).toFixed(1) }}h</div>
              <button
                @click="goalEditing = !goalEditing"
                class="gp-icon-btn w-6 h-6 -mr-1"
                :aria-label="goalHours ? 'Edit weekly goal' : 'Set a weekly goal'"
                :title="goalHours ? 'Edit weekly goal' : 'Set a weekly goal'"
              >
                <Pencil :size="12" />
              </button>
            </div>
            <div class="gp-label mt-1">{{ goalHours ? `of ${goalHours}h this week` : 'This week' }}</div>
            <div v-if="goalHours" class="w-full bg-stone-200 h-1.5 mt-2 overflow-hidden flex">
              <div v-for="(seg, i) in goalSegments" :key="i"
                class="h-1.5 transition-[width] duration-500 ease-out"
                :style="{ width: seg.percent + '%', backgroundColor: seg.color }"
                :title="`${seg.name} · ${(seg.minutes / 60).toFixed(1)}h`"
                :aria-label="`${seg.name}: ${(seg.minutes / 60).toFixed(1)} hours`"
              ></div>
            </div>
          </div>
        </div>

        <!-- text legend so the weekly split isn't conveyed by colour alone -->
        <div v-if="goalHours && goalSegments.length > 1" class="flex flex-wrap justify-end gap-x-3 gap-y-0.5 mt-1.5">
          <span v-for="(seg, i) in goalSegments" :key="i" class="inline-flex items-center gap-1 text-[11px] text-muted">
            <span class="w-1.5 h-1.5" :style="{ backgroundColor: seg.color }"></span>
            {{ seg.name }}
          </span>
        </div>
        <div v-if="goalHours && goalProgress >= 100" class="flex items-center justify-end gap-1 text-xs text-garden-600 mt-1.5 font-semibold">
          <Sprout :size="13" /> Goal reached — lovely work!
        </div>

        <!-- Goal Edit Inline -->
        <div v-if="goalEditing" class="mt-3 flex items-center gap-2">
          <input v-model.number="goalHours" type="number" min="0.5" step="0.5" placeholder="e.g. 5"
            class="gp-input w-24 py-1.5"
            aria-label="Weekly goal in hours"
          />
          <span class="text-xs text-muted">hours/week</span>
          <button @click="saveGoalInput" class="text-xs text-garden-700 hover:text-ink font-bold uppercase tracking-[0.06em]">Save</button>
          <button @click="goalEditing = false; goalHours = weeklyGoal" class="text-xs text-muted hover:text-ink">Cancel</button>
        </div>

        <!-- Today's seed: one gentle next-best-action, computed from the data -->
        <div class="flex items-start gap-2 mt-4 mb-3 py-2.5 border-y border-line text-sm text-ink">
          <component :is="nextActionUi.icon" :size="15" class="flex-shrink-0 mt-0.5" :class="nextActionUi.classes" />
          <span>{{ nextAction.message }}</span>
        </div>

        <!-- Words due for review: one tap into a short round. -->
        <WordsDueCard :languages="data.languages" @review="openReview(null)" @add-word="openCapture(null)" />

        <!-- Books being read: renders nothing unless one is open. -->
        <ReadingNow
          :languages="data.languages"
          @start-book="openStartBook"
          @review="openReview"
          @add-word="openBookCapture"
          @scan-page="openBookScan"
          @finish="finishBook"
          @set-aside="setAsideBook"
        />

        <!-- Today's stamps: what's already been logged today, dated -->
        <div v-if="todayStamps.length" class="grid grid-cols-2 gap-3 mb-4" aria-label="Logged today">
          <SessionStamp
            v-for="(e, i) in todayStamps"
            :key="e.id"
            :index="i"
            :color="getLanguageColor(e.languageId)"
            :top="`${todayStampDate} · ${e.type}`"
            :bottom="`${getLanguageName(e.languageId)} · ${fmtMinutes(e.hours * 60 + e.minutes)}`"
            :minutes="e.hours * 60 + e.minutes"
          />
        </div>

        </div>
      </section>

      <!-- Filter (bare pills, no card shell) -->
      <FilterBar
        :languages="data.languages"
        @filter-change="updateFilter"
        class="mb-4"
      />

      <!-- Hero: Heatmap -->
      <section class="border-t border-ink pt-4 mb-10" aria-label="Your garden over time">
        <div class="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
          <TimeframeSelector
            class="flex-1"
            :view-mode="viewMode"
            :view-date="viewDate"
            @mode-change="updateViewMode"
            @navigate="navigateView"
          />
          <div class="flex items-center gap-4 flex-shrink-0">
            <div>
              <div class="font-display text-xl font-bold text-stone-800 leading-none tabular-nums">{{ heroActiveDays }}</div>
              <div class="text-[10px] text-stone-400 uppercase tracking-wide mt-0.5">days</div>
            </div>
            <div class="w-px h-7 bg-line"></div>
            <div>
              <div class="font-display text-xl font-bold text-stone-800 leading-none tabular-nums">{{ heroHours }}h</div>
              <div class="text-[10px] text-stone-400 uppercase tracking-wide mt-0.5">logged</div>
            </div>
            <div class="w-px h-7 bg-line"></div>
            <div>
              <div class="font-display text-xl font-bold text-stone-800 leading-none tabular-nums">{{ heroSessions }}</div>
              <div class="text-[10px] text-stone-400 uppercase tracking-wide mt-0.5">sessions</div>
            </div>
          </div>
        </div>
        <div class="flex flex-col lg:flex-row lg:items-start gap-6">
          <div class="flex-1 min-w-0">
            <Heatmap
              :entries="filteredEntries"
              :languages="data.languages"
              :filter="activeFilter"
              :view-mode="viewMode"
              :view-date="viewDate"
              @navigate="navigateView"
            />
          </div>
          <div class="w-full lg:w-72 flex-shrink-0 border-t border-ink pt-2 lg:border-t-0 lg:pt-0">
            <!-- PROTOTYPE: `?jar` swaps the bloom's flower for the sand jar. -->
            <LanguageBloom :entries="periodAllEntries" :languages="data.languages" :period-label="periodLabel" :jar="jarPreview" :weekly-goal="weeklyGoal" :range="heroPeriodRange" />
          </div>
        </div>
      </section>

      <!-- Weekly rhythm: when in the week you practise, stacked by language -->
      <section class="border-t border-ink pt-4 mb-10" aria-label="Weekly rhythm">
        <WeeklyRhythm
          :entries="heroPeriodEntries"
          :languages="data.languages"
          :order="languagesByRecent.map((l) => l.id)"
          :start="heroPeriodRange.start"
          :end="heroPeriodRange.end"
          :period-label="periodLabel"
        />
      </section>

      <!-- Analytics — tabbed so the page stays calm instead of a long stack -->
      <div class="mb-6">
        <div class="flex items-center gap-5 border-b border-line mb-4 overflow-x-auto" role="tablist" aria-label="Analytics">
          <button
            v-for="t in analyticsTabs"
            :key="t.key"
            @click="analyticsTab = t.key"
            role="tab"
            :aria-selected="analyticsTab === t.key"
            class="pb-2 -mb-px border-b-2 text-sm font-semibold whitespace-nowrap transition-colors"
            :class="analyticsTab === t.key ? 'border-ink text-ink' : 'border-transparent text-stone-500 hover:text-ink'"
          >
            {{ t.label }}
          </button>
        </div>
        <div :key="analyticsTab" class="animate-fade-up">
          <InsightCard
            v-if="analyticsTab === 'insights'"
            :entries="filteredEntries"
            :languages="data.languages"
            :view-mode="viewMode"
            :view-date="viewDate"
          />
          <ActivityBreakdown
            v-else-if="analyticsTab === 'activity'"
            :entries="heroPeriodEntries"
            :languages="data.languages"
            :period-label="periodLabel"
          />
          <FluencyHorizon
            v-else
            :entries="data.entries"
            :languages="data.languages"
            :native-language="nativeLanguage"
            @manage="showLangManager = true"
            @update-language="updateLanguage"
          />
        </div>
      </div>

      <!-- Recent Sessions: the passport's stamp pages, newest first -->
      <section class="mt-10 border-t border-ink pt-4" aria-label="Recent sessions">
        <h3 class="gp-title text-lg mb-4">Recent sessions</h3>

        <div v-if="recentStory.length" class="space-y-5">
          <template v-for="item in recentStory" :key="item.key">
            <!-- Week digest: one line marking the start of a new week -->
            <div
              v-if="item.itemType === 'digest'"
              class="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.06em] text-muted pt-1 first:pt-0 [&>span]:whitespace-nowrap"
            >
              <span class="font-semibold text-ink">{{ item.label }}</span>
              <template v-if="item.totalMinutes > 0">
                <span class="text-stone-300">·</span>
                <span class="tabular-nums">{{ fmtMinutes(item.totalMinutes) }}</span>
                <span class="text-stone-300">·</span>
                <span>{{ item.activeDays }} {{ item.activeDays === 1 ? 'day' : 'days' }}</span>
                <span v-if="item.topLanguageName" class="text-stone-300">·</span>
                <span v-if="item.topLanguageName">mostly {{ item.topLanguageName }}</span>
              </template>
              <span class="flex-1 min-w-[1rem] h-px bg-line"></span>
            </div>

            <!-- Day block -->
            <div v-else>
              <div class="flex items-baseline gap-2 pb-1.5 mb-1 border-b border-ink">
                <span class="font-display text-sm font-extrabold uppercase tracking-[0.04em] text-ink">{{ item.label }}</span>
                <span v-if="item.totalFormatted" class="ml-auto font-mono text-[11px] text-muted tabular-nums uppercase">{{ item.totalFormatted }}</span>
              </div>

              <!-- Per-day language mix — same visual grammar as the weekly goal bar -->
              <div v-if="item.mix.length > 1" class="flex gap-px h-1 overflow-hidden mb-1 bg-stone-200">
                <div
                  v-for="seg in item.mix"
                  :key="seg.name"
                  class="h-1"
                  :style="{ width: seg.percent + '%', backgroundColor: seg.color }"
                  :title="`${seg.name} · ${Math.round(seg.percent)}%`"
                ></div>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-3 gap-y-3 pt-2">
                <template v-for="(row, ri) in item.rows" :key="row.id">
                  <SessionStamp
                    v-if="row.kind === 'session'"
                    class="group"
                    :index="ri"
                    :color="getLanguageColor(row.languageId)"
                    :top="`${getLanguageName(row.languageId)} · ${row.type}`"
                    :bottom="fmtMinutes(row.hours * 60 + row.minutes)"
                    :minutes="row.hours * 60 + row.minutes"
                    :note="row.notes || ''"
                  >
                    <template #actions>
                      <span class="flex items-center -mr-1 -my-1 text-muted">
                        <button @click="openEdit(row)" class="p-1 hover:text-ink transition-colors" title="Edit session" aria-label="Edit session">
                          <Pencil :size="12" />
                        </button>
                        <button @click="confirmDeleteEntry(row)" class="p-1 hover:text-official transition-colors" title="Delete session" aria-label="Delete session">
                          <Trash2 :size="12" />
                        </button>
                      </span>
                    </template>
                  </SessionStamp>
                  <!-- Reading-progress row: pages, stamped in the book's language ink -->
                  <SessionStamp
                    v-else
                    :index="ri"
                    :color="row.color"
                    :top="`Read · ${row.pagesRead} pp`"
                    :bottom="row.minutes ? fmtMinutes(row.minutes) : ''"
                    :minutes="row.minutes || 0"
                    :note="row.bookTitle"
                  />
                </template>
              </div>
            </div>
          </template>

          <button
            v-if="visibleTimelineRows.length < timelineRows.length"
            @click="recentLimit += 10"
            class="gp-btn-ghost w-full py-2.5 text-sm"
          >
            Show more
          </button>
        </div>

        <div v-else class="text-center py-10 text-stone-400">
          <SproutIcon class="w-12 h-12 mx-auto mb-3 opacity-50 animate-sway" />
          <p class="text-sm">No sessions yet — plant your first seed above.</p>
        </div>
      </section>
      </template>

      <WordGardenView
        v-else-if="navView === 'words'"
        :languages="data.languages"
        :entries="data.entries"
        :advanced-ids="vocabAdvancedIds"
        @review="openReview"
        @add-word="openCapture"
      />

      <SocialView v-else />
    </div>
    </template>

    <!-- Language Manager Modal -->
    <LanguageManager
      :languages="data.languages"
      :entries="data.entries"
      :weekly-goal="goalHours"
      :native-language="nativeLanguage"
      :visible="showLangManager"
      @add-language="addLanguage"
      @delete-language="deleteLanguage"
      @update-language="updateLanguage"
      @set-native-language="saveNativeLanguage"
      @close="showLangManager = false"
    />

    <GardenerProfile
      mode="self"
      :visible="showProfile"
      :self="selfProfileInput"
      @close="showProfile = false"
      @save-bio="saveBio"
      @save-garden-name="saveGardenName"
      @save-variant="saveVariant"
      @go-to-friends="showProfile = false; navView = 'friends'"
    />

    <!-- Word review and capture live here so My Garden and the Words tab
         share them. -->
    <ReviewSession
      v-if="showReview"
      :languages="data.languages"
      :scope-ids="reviewScopeIds"
      @close="onReviewClose"
    />
    <WordCaptureModal
      v-if="captureOpen"
      :languages="data.languages"
      :entries="data.entries"
      :preset-language-id="capturePresetLanguageId"
      :source-book-id="captureBook?.id ?? null"
      :source-title="captureBook?.title ?? null"
      @close="captureOpen = false; captureBook = null"
    />

    <!-- Books: started from the log sheet or the Reading card. -->
    <StartBookModal
      :visible="startBookOpen"
      :languages="languagesByRecent"
      :language-code="startBookCode"
      @close="startBookOpen = false"
      @started="startBookOpen = false"
    />
    <ScanPageModal
      :visible="Boolean(scanBook)"
      :languages="data.languages"
      :entries="data.entries"
      :preset-language-id="scanBook?.languageId ?? null"
      :source-book-id="scanBook?.book.id ?? null"
      :book-title="scanBook?.book.title ?? null"
      :book-language-code="scanBook ? bookLanguageCode(scanBook.book) : null"
      @close="scanBook = null"
    />
    <ConfirmDialog
      :visible="!!asideTarget"
      title="Set this book aside?"
      :message="asideTarget ? `“${asideTarget.title}” leaves your Reading card. Its pages and the words you found in it are kept.` : ''"
      confirm-label="Set aside"
      @confirm="confirmSetAside"
      @cancel="asideTarget = null"
    />

    <EditSession
      :entry="editingEntry"
      :languages="data.languages"
      :visible="editingVisible"
      @save="saveEdit"
      @close="editingVisible = false; editingEntry = null"
    />

    <ConfirmDialog
      :visible="showDeleteConfirm"
      title="Delete session?"
      message="This will permanently remove this logged session. This cannot be undone."
      confirm-label="Delete"
      danger
      @confirm="executeDelete"
      @cancel="cancelDelete"
    />

    <!-- Logging lives in one place: the floating Log button opens the sheet,
         from any section. -->
    <template v-if="user && loaded && data.languages.length">
      <Transition name="fab">
        <button v-if="!logSheetOpen && !arrangeLanguage" class="log-fab" @click="logSheetOpen = true" aria-label="Log a session" aria-haspopup="dialog">
          <Sprout :size="20" />
          <span>Log</span>
        </button>
      </Transition>
      <LogSheet
        :open="logSheetOpen"
        :languages="languagesByRecent"
        :entries="data.entries"
        :saved-books="booksApi.savedBooks.value"
        @close="logSheetOpen = false"
        @add-entry="addEntry"
        @quick-add="quickAddEntry"
        @start-book="openStartBook"
      />
    </template>
    <Toast />
  </div>
</template>

<script setup>
import { ref, computed, watch, watchEffect, provide, onMounted, onBeforeUnmount, nextTick } from 'vue'
import {
  Settings, Pencil, Trash2, Sprout, Users, Flame, ChevronDown, LogOut, BookOpen, User, Target, Droplets,
  Layers, BookMarked, Headphones, MessageCircle, PenLine, Volume2, Leaf,
} from 'lucide-vue-next'
import { useAuth } from './composables/useAuth.js'
import { useStorage } from './composables/useStorage.js'
import { useToast } from './composables/useToast.js'
import { useBooks } from './composables/useBooks.js'
import { useLanguageLookup } from './composables/useLanguageLookup.js'
import { useTimeframe } from './composables/useTimeframe.js'
import { useWeeklyGoal } from './composables/useWeeklyGoal.js'
import { localDateStr, currentStreak, getMonthRange, getQuarterRange, getYearRange } from './lib/date.js'
import { levelForHours } from './lib/proficiency.js'
import { computeNextAction } from './lib/nextAction.js'
import { detectMilestone } from './lib/milestones.js'
import { mergeTimelineRows, groupRowsByDay, dayLanguageMix, weekStartFor, weekSummary } from './lib/recentActivity.js'
import { codeForName } from './lib/bookLanguages.js'
import { languagesByActivity } from './lib/languageOrder.js'
import AuthScreen from './components/AuthScreen.vue'
import LanguageSetup from './components/LanguageSetup.vue'
import LogSheet from './components/LogSheet.vue'
import LanguageBloom from './components/almanac/LanguageBloom.vue'
import WeeklyRhythm from './components/almanac/WeeklyRhythm.vue'
import LanguageManager from './components/LanguageManager.vue'
import FilterBar from './components/FilterBar.vue'
import TimeframeSelector from './components/TimeframeSelector.vue'
import Heatmap from './components/Heatmap.vue'
import InsightCard from './components/InsightCard.vue'
import FluencyHorizon from './components/FluencyHorizon.vue'
import ActivityBreakdown from './components/ActivityBreakdown.vue'
import EditSession from './components/EditSession.vue'
import SproutIcon from './components/SproutIcon.vue'
import BloomAvatar from './components/BloomAvatar.vue'
import PlotCarousel from './components/garden/PlotCarousel.vue'
import PlotEditor from './components/garden/PlotEditor.vue'
import SessionStamp from './components/SessionStamp.vue'
import { useGardenPlots } from './composables/useGardenPlots.js'
import { formatSeeds } from './lib/gardenEconomy.js'
import GardenerProfile from './components/GardenerProfile.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import Toast from './components/Toast.vue'
import SocialView from './components/social/SocialView.vue'
import WordGardenView from './components/wordgarden/WordGardenView.vue'
import WordsDueCard from './components/wordgarden/WordsDueCard.vue'
import ReviewSession from './components/wordgarden/ReviewSession.vue'
import WordCaptureModal from './components/wordgarden/WordCaptureModal.vue'
import ScanPageModal from './components/wordgarden/ScanPageModal.vue'
import ReadingNow from './components/reading/ReadingNow.vue'
import StartBookModal from './components/reading/StartBookModal.vue'
import { bookLanguageCode, finishedCountByLanguage, languageForBook } from './lib/bookStats.js'
import { useSocial } from './composables/useSocial.js'
import { useVocab } from './composables/useVocab.js'
import { growthStage, stageRank, BLOOMS } from './lib/avatar.js'
import { bloomFaviconDataUri } from './lib/favicon.js'
import { plantedOnLabel, gardenAnniversary } from './lib/profileStats.js'

const { user, loading: authLoading, signIn, signUp, signOut, resetPassword } = useAuth()
provide('auth', { signIn, signUp, resetPassword })
const toast = useToast()

const social = useSocial()
provide('social', social)

// Books live in the log flow now (no Library tab): the Reading card on My
// Garden, "Start a book" in the log sheet, and reading rows in Recent
// Sessions all read this one module-singleton (shared with GardenerProfile);
// its load is cached (30s TTL) and runs once per session.
const booksApi = useBooks()
// languageId → books finished in it; each plot grows a reading stack.
const booksFinishedByLanguage = computed(() =>
  finishedCountByLanguage(booksApi.savedBooks.value, data.value.languages)
)
// Word Garden state — a module singleton like useBooks. Called here so the
// nav dot and the My Garden "words to review" card work without visiting the
// tab; one cached read per session for every user, same trade as booksApi.
const vocab = useVocab()
// languageId → words reviewed today; a bee visits that language's plot.
const wordsReviewedToday = computed(() => {
  const today = localDateStr(new Date())
  const out = {}
  for (const w of vocab.words.value) {
    if (w.lastReviewedAt === today) out[w.languageId] = (out[w.languageId] || 0) + 1
  }
  return out
})

// Garden plots: seeds + owned decorations (see useGardenPlots).
// `plotCarousel` lets a log jump the hero to that language's plot;
// `arrangeLanguageId` opens the PlotEditor for one plot.
const gardenPlots = useGardenPlots()
const plotCarousel = ref(null)
const arrangeLanguageId = ref(null)
// Top-level view: 'garden' | 'words' | 'friends'. Persisted;
// migrates the previous boolean 'garten:socialMode' key on first load so
// existing users who were on the Friends tab stay there. (Named navView to
// avoid colliding with useTimeframe's heatmap `viewMode`.) Unknown stored
// values fall back to 'garden' — without the whitelist a stale/renamed value
// (e.g. the removed 'library') would silently land on the bare v-else view
// (Friends) instead.
const NAV_VIEW_KEY = 'garten:viewMode'
const NAV_VIEWS = ['garden', 'words', 'friends']
const NAV_TABS = [
  { key: 'garden', label: 'My Garden' },
  { key: 'words', label: 'Words' },
  { key: 'friends', label: 'Friends' },
]
const storedNavView =
  localStorage.getItem(NAV_VIEW_KEY) ||
  (localStorage.getItem('garten:socialMode') === 'true' ? 'friends' : 'garden')
const navView = ref(NAV_VIEWS.includes(storedNavView) ? storedNavView : 'garden')
watch(navView, (val) => localStorage.setItem(NAV_VIEW_KEY, val))

// Account menu — consolidates identity, language management and sign-out so
// the header carries motivation + action, not a button cluster.
const userMenuOpen = ref(false)
const userMenuRef = ref(null)
const userEmail = computed(() => user.value?.email || '')
// Drives the header avatar's growth stage — logged hours only (no prior-hours
// credit): the plant reflects the garden tended here.
const totalLoggedHours = computed(() =>
  data.value.entries.reduce((sum, e) => sum + e.hours * 60 + e.minutes, 0) / 60
)


function openLangManager() {
  userMenuOpen.value = false
  showLangManager.value = true
}
// My profile — a personal garden dashboard. Ensure the (cheap) profile row is
// loaded so name/handle/bio/bloom appear even if the Friends view was never
// opened this session; this fetches only the single profiles row, not the
// whole social layer.
const showProfile = ref(false)
function openProfile() {
  userMenuOpen.value = false
  if (!social.profileLoaded.value) social.loadProfile()
  showProfile.value = true
}
function saveBio(bio) {
  if (social.profile.value) social.updateProfile({ bio: bio || null })
}
function saveVariant(variant) {
  if (social.profile.value) social.updateProfile({ avatar_variant: variant })
}
function saveGardenName(name) {
  if (social.profile.value) social.updateProfile({ garden_name: name || null })
}

// The user's chosen garden name, surfaced in the header subtitle and the
// GardenerProfile modal. Falls back to the static "Where your language
// learning grows." copy when unset (handled in the template).
const gardenName = computed(() => (social.profile.value?.garden_name || '').trim())

// Load the (cheap, single-row) profile as soon as we know who's signed in, so
// the tab title and favicon can react to the garden name / bloom colour
// without requiring a visit to Friends or "My profile" first.
watch(user, (u) => {
  if (u && !social.profileLoaded.value) social.loadProfile()
}, { immediate: true })

// Tab title mirrors the header subtitle: the garden name when set, otherwise
// the plain app name.
watchEffect(() => {
  document.title = gardenName.value ? `${gardenName.value} · Garten` : 'Garten'
})

// Favicon picks up the chosen bloom colour so the browser tab itself carries
// a little personalisation; reverts to the static sprout icon when no bloom
// is chosen.
const DEFAULT_FAVICON = '/sprout_icon.svg'
watchEffect(() => {
  const link = document.querySelector('link[rel="icon"]')
  if (!link) return
  const variant = social.profile.value?.avatar_variant
  const bloom = variant != null ? BLOOMS[variant] : null
  link.href = bloom ? bloomFaviconDataUri(bloom.petal, bloom.center) : DEFAULT_FAVICON
})
function signOutFromMenu() {
  userMenuOpen.value = false
  signOut()
}
function onUserMenuDocClick(e) {
  if (userMenuOpen.value && userMenuRef.value && !userMenuRef.value.contains(e.target)) {
    userMenuOpen.value = false
  }
}
onMounted(() => document.addEventListener('click', onUserMenuDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onUserMenuDocClick))

// The log sheet, opened from the floating Log button.
const logSheetOpen = ref(false)

// Analytics tabs keep Insights / Activity / Horizon to one panel at a time.
const analyticsTab = ref('insights')
const analyticsTabs = [
  { key: 'insights', label: 'Insights' },
  { key: 'activity', label: 'Activity' },
  { key: 'horizon', label: 'Horizon' },
]

const { data, loaded, loadError, weeklyGoal, nativeLanguage, addEntry: storageAddEntry, addLanguage: storageAddLanguage, deleteLanguage: storageDeleteLanguage, deleteEntry: storageDeleteEntry, updateEntry: storageUpdateEntry, updateLanguage: storageUpdateLanguage, saveGoal, saveNativeLanguage, markFirstBloom: storageMarkFirstBloom, retryLoad } = useStorage()

const { nameFor, colorFor } = useLanguageLookup(() => data.value.languages)

// "Your Garden" hero — collapsed state persists. Default open; user-opted
// close writes 'false' so reloads keep it hidden.
const GARDEN_SCENE_OPEN_KEY = 'garten:gardenSceneOpen'
const gardenSceneOpen = ref(localStorage.getItem(GARDEN_SCENE_OPEN_KEY) !== 'false')
watch(gardenSceneOpen, (v) => localStorage.setItem(GARDEN_SCENE_OPEN_KEY, v ? 'true' : 'false'))

const setupActive = ref(false)

watch([loaded, data], () => {
  if (loaded.value && data.value.languages.length === 0 && data.value.entries.length === 0) {
    setupActive.value = true
  }
})

const finishSetup = () => {
  setupActive.value = false
}

const activeFilter = ref({ language: null, types: [] })
const { viewMode, viewDate, updateViewMode, navigateView } = useTimeframe()
const showLangManager = ref(false)
const editingEntry = ref(null)
const editingVisible = ref(false)
const deleteTarget = ref(null)
const showDeleteConfirm = ref(false)

const filteredEntries = computed(() => {
  return data.value.entries.filter(entry => {
    if (activeFilter.value.language && entry.languageId !== activeFilter.value.language) return false
    if (activeFilter.value.types.length > 0 && !activeFilter.value.types.includes(entry.type)) return false
    return true
  })
})

const heroPeriodRange = computed(() => {
  const d = viewDate.value
  let range
  switch (viewMode.value) {
    case 'month': range = getMonthRange(d); break
    case 'quarter': range = getQuarterRange(d); break
    case 'year': range = getYearRange(d); break
    default: range = getMonthRange(d)
  }
  return { start: localDateStr(range.start), end: localDateStr(range.end) }
})

// "December 2026" / "Q4 2026" / "2026", for chart captions.
const periodLabel = computed(() => {
  const d = viewDate.value
  if (viewMode.value === 'year') return String(d.getFullYear())
  if (viewMode.value === 'quarter') return `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
})

// PROTOTYPE: open the app with `?jar` to see Top languages as a sand jar.
const jarPreview = new URLSearchParams(location.search).has('jar')

// Every language in the period (ignores the FilterBar), for Top languages.
const periodAllEntries = computed(() => {
  const { start, end } = heroPeriodRange.value
  return data.value.entries.filter((e) => e.date >= start && e.date <= end)
})

// Languages busiest-first (last 30 days, then lifetime): plot tabs, the log
// sheet's chips and the rhythm chart's stacking order all use this.
const languagesByRecent = computed(() => languagesByActivity(data.value.languages, data.value.entries))

const heroPeriodEntries = computed(() => {
  const { start, end } = heroPeriodRange.value
  return filteredEntries.value.filter(e => e.date >= start && e.date <= end)
})

const heroActiveDays = computed(() => new Set(heroPeriodEntries.value.map(e => e.date)).size)
const heroHours = computed(() =>
  (heroPeriodEntries.value.reduce((sum, e) => sum + e.hours * 60 + e.minutes, 0) / 60).toFixed(1)
)
const heroSessions = computed(() => heroPeriodEntries.value.length)

const recentLimit = ref(10)

const fmtMinutes = (totalMinutes) => {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h && m) return `${h}h ${m}m`
  if (h) return `${h}h`
  return `${m}m`
}

const relativeDayLabel = (dateStr) => {
  const date = new Date(dateStr + 'T00:00:00')
  const today = new Date(localDateStr(new Date()) + 'T00:00:00')
  const diffDays = Math.round((today - date) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays > 1 && diffDays < 7) return date.toLocaleDateString(undefined, { weekday: 'long' })
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

// Recent sessions, told as a story: study sessions merged with reading
// progress, grouped by day, with a per-day language mix and a digest divider
// at the start of each represented week. Reading rows are joined against
// useBooks' bulk-loaded progress + saved books (see useBooks.js) — a lazy,
// cached, best-effort enrichment that degrades to sessions-only if it fails.
const sessionRows = computed(() => data.value.entries.map((e) => ({ ...e, kind: 'session' })))
const readingRows = computed(() => {
  const booksById = new Map(booksApi.savedBooks.value.map((b) => [b.id, b]))
  return booksApi.readingProgress.value.map((r) => {
    const book = booksById.get(r.bookId)
    const lang = book ? data.value.languages.find((l) => codeForName(l.name) === book.languageCode) : null
    return {
      id: `progress-${r.id}`,
      date: r.date,
      createdAt: r.createdAt,
      kind: 'reading',
      bookTitle: book?.title || 'a book',
      pagesRead: r.pagesRead,
      minutes: r.minutes,
      color: lang?.color || '#a8a29e',
    }
  })
})
const timelineRows = computed(() => mergeTimelineRows(sessionRows.value, readingRows.value))
const visibleTimelineRows = computed(() => timelineRows.value.slice(0, recentLimit.value))

const recentStory = computed(() => {
  const groups = groupRowsByDay(visibleTimelineRows.value)
  const items = []
  let lastWeek = null
  for (const group of groups) {
    const wk = weekStartFor(group.date)
    if (wk !== lastWeek) {
      items.push({ itemType: 'digest', key: `digest-${wk}`, ...weekSummary(data.value.entries, data.value.languages, group.date) })
      lastWeek = wk
    }
    const dayEntries = group.rows.filter((r) => r.kind === 'session')
    const totalMinutes = dayEntries.reduce((s, e) => s + e.hours * 60 + e.minutes, 0)
    items.push({
      itemType: 'day',
      key: group.date,
      date: group.date,
      label: relativeDayLabel(group.date),
      totalFormatted: dayEntries.length ? fmtMinutes(totalMinutes) : null,
      mix: dayLanguageMix(dayEntries, data.value.languages),
      rows: group.rows,
    })
  }
  return items
})

const ACTIVITY_ICONS = {
  reading: BookOpen,
  grammar: Layers,
  vocabulary: BookMarked,
  listening: Headphones,
  speaking: MessageCircle,
  writing: PenLine,
  pronunciation: Volume2,
}
function activityIcon(type) {
  return ACTIVITY_ICONS[type] || Sprout
}

const todayStreak = computed(() => currentStreak(data.value.entries.map(e => e.date)))
const arrangeLanguage = computed(() => data.value.languages.find((l) => l.id === arrangeLanguageId.value) || null)

// "+12 seeds" / "+12 seeds · a gift is in your tray", or '' when nothing was earned.
function seedsNote(earned) {
  if (!earned) return ''
  const parts = []
  if (earned.delta > 0) parts.push(`+${earned.delta} seeds`)
  if (earned.newItems > 0) parts.push(earned.newItems === 1 ? 'a gift is in your tray' : `${earned.newItems} gifts are in your tray`)
  return parts.join(' · ')
}

// Today's sessions as dated stamps above the log CTA (newest first, max 4).
const todayStamps = computed(() => {
  const today = localDateStr(new Date())
  return data.value.entries
    .filter((e) => e.date === today)
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
    .slice(0, 4)
})
const todayStampDate = computed(() =>
  new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()
)

const todayMinutes = computed(() => {
  const today = localDateStr(new Date())
  const todayEntries = data.value.entries.filter(e => e.date === today)
  return todayEntries.reduce((sum, e) => sum + e.hours * 60 + e.minutes, 0)
})

const { goalHours, goalEditing, weekMinutes, goalProgress, goalSegments, saveGoalInput } = useWeeklyGoal(
  computed(() => data.value.entries),
  computed(() => data.value.languages),
  weeklyGoal,
  // A goal change recomputes this week's +40 server-side; refresh the balance.
  async (hours) => { await saveGoal(hours); gardenPlots.afterEarning() }
)

// Everything the self-profile modal renders from — assembled here so it reads
// App.vue's single useStorage instance (rather than re-instantiating it) and
// stays live while the modal is open. Books are loaded lazily inside the modal.
const selfProfileInput = computed(() => ({
  userId: user.value?.id || '',
  email: user.value?.email || '',
  createdAt: user.value?.created_at || null,
  profile: social.profile.value,
  entries: data.value.entries,
  languages: data.value.languages,
  nativeLanguage: nativeLanguage.value,
  streak: todayStreak.value,
  totalHours: totalLoggedHours.value,
}))

// "Today's seed" — the single next-best-action shown in the header card.
const nextAction = computed(() =>
  computeNextAction({
    entries: data.value.entries,
    languages: data.value.languages,
    todayMinutes: todayMinutes.value,
    weekMinutes: weekMinutes.value,
    goalHours: goalHours.value,
    plantedAt: user.value?.created_at ?? null,
  })
)
const NEXT_ACTION_TONES = {
  urgent: { icon: Flame, classes: 'text-official' },
  opportunity: { icon: Target, classes: 'text-garden-600' },
  nudge: { icon: Target, classes: 'text-official' },
  gentle: { icon: Sprout, classes: 'text-muted' },
  calm: { icon: Sprout, classes: 'text-garden-600' },
}
const NEXT_ACTION_ICONS = { flame: Flame, target: Target, sprout: Sprout, droplets: Droplets, leaf: Leaf }
const nextActionUi = computed(() => {
  const tone = NEXT_ACTION_TONES[nextAction.value.tone] || NEXT_ACTION_TONES.gentle
  return { icon: NEXT_ACTION_ICONS[nextAction.value.icon] || Sprout, classes: tone.classes }
})

const updateFilter = (filter) => {
  activeFilter.value = filter
}

// Snapshot of the milestone-relevant aggregates, taken before and after a log
// so we can detect a threshold the session just crossed. Logged hours per
// language exclude prior-hours credit; the CEFR level uses prior+logged. The
// `stageRank` and `firstBloomAt` fields power the "your X just bloomed" one-
// time celebration; `name` uses the lookup so the toast reads with whatever
// nickname the user has set, not the canonical language name.
function milestoneSnapshot() {
  const loggedByLang = {}
  for (const e of data.value.entries) {
    loggedByLang[e.languageId] = (loggedByLang[e.languageId] || 0) + e.hours * 60 + e.minutes
  }
  const langs = {}
  for (const l of data.value.languages) {
    const logged = (loggedByLang[l.id] || 0) / 60
    const total = (Number(l.prior_hours) || 0) + logged
    langs[l.id] = {
      name: nameFor(l.id),
      hours: logged,
      level: levelForHours(l.name, total, nativeLanguage.value),
      stageRank: stageRank(growthStage(logged)),
      firstBloomAt: l.first_bloom_at || null,
    }
  }
  return {
    streak: currentStreak(data.value.entries.map((e) => e.date)),
    weekReached: !!goalHours.value && weekMinutes.value >= goalHours.value * 60,
    langs,
  }
}

// Logging a session is the one moment stats should feed back: snapshot around
// the add, and if it pushed the user across a milestone, celebrate it quietly.
// First-bloom wins over the other milestones — the moment a language visibly
// grows on the avatar is the most memorable beat, so it gets the toast. The
// corresponding `first_bloom_at` write goes through useStorage so the cache
// stays in step with Supabase and the next add won't re-trigger the moment.
// Returns { id, milestone } so the one-tap quick path can offer a 5s Undo
// against the just-inserted row (id comes straight from useStorage, not by
// fishing the array — race-safe even if two adds are in flight).
// `quiet`: the caller shows its own toast and folds the seeds note into it
// (the quick "Plant again" path does, alongside its Undo).
const addEntry = async (entry, { quiet = false } = {}) => {
  // bookId/pagesRead are LogSheet's optional "link this reading session to a
  // book" fields — not part of the entries table, so they're stripped before
  // the study entry is saved and handled separately below.
  const { bookId, pagesRead, ...entryFields } = entry
  const before = milestoneSnapshot()
  const inserted = await storageAddEntry(entryFields)
  const after = milestoneSnapshot()
  const milestone = detectMilestone(before, after)
  if (milestone?.kind === 'first_bloom' && milestone.langId) {
    await storageMarkFirstBloom(milestone.langId)
  }

  // The insert (and any first-bloom stamp) has already run the seed triggers
  // server-side, so the balance delta is ready to read. Jump the hero to the
  // plot that was just watered.
  let note = ''
  if (inserted) {
    plotCarousel.value?.water(entryFields.languageId)
    note = seedsNote(await gardenPlots.afterEarning())
  }
  if (milestone) toast.show(note ? `${milestone.message} ${note}.` : milestone.message, 'celebrate', 6000)
  else if (note && !quiet) toast.show(note, 'celebrate', 3500)

  // Optional book link: advance the book's page. Reaching the last page
  // finishes it (status → read), which adds it to the plot's reading stack.
  if (bookId && pagesRead > 0) {
    const result = await booksApi.quickLog(bookId, pagesRead)
    if (result?.error) toast.error(result.error)
    else if (result?.book?.record?.status === 'read') await celebrateFinished(result.book)
  }

  return { id: inserted?.id || null, milestone, note: milestone ? '' : note }
}

// ── Books (no Library tab: they live in the log flow + Reading card) ──
const startBookOpen = ref(false)
const startBookCode = ref(null)
function openStartBook(code) {
  startBookCode.value = typeof code === 'string' ? code : null
  startBookOpen.value = true
}

// A finished book joins its language's reading stack; the server's
// finished-book trigger has already awarded its seeds.
async function celebrateFinished(book) {
  const lang = languageForBook(book, data.value.languages)
  const note = seedsNote(await gardenPlots.afterEarning())
  const where = lang ? ` It joins the stack in your ${lang.name} plot.` : ''
  toast.show(`Finished “${book.title}”.${where}${note ? ` ${note}.` : ''}`, 'celebrate', 6000)
  if (lang) plotCarousel.value?.selectById(lang.id)
}

async function finishBook(book) {
  const result = await booksApi.finishBook(book.id)
  if (result?.book) await celebrateFinished(result.book)
}

// "Set aside": off the Reading card, nothing deleted (status back to
// want_to_read, which nothing shows any more; starting it again resumes).
const asideTarget = ref(null)
function setAsideBook(book) {
  asideTarget.value = book
}
async function confirmSetAside() {
  const book = asideTarget.value
  asideTarget.value = null
  if (book) await booksApi.updateRecord(book.id, { status: 'want_to_read' })
}

const scanBook = ref(null) // { book, languageId }
function openBookScan(book, language) {
  scanBook.value = { book, languageId: language?.id ?? null }
}

// Quick path used by the "Plant again" chips on the collapsed log surface.
// Same milestone-aware add as the full stepper, plus a 5s Undo toast —
// the user can pull back the entry they just planted without leaving the
// header. If the entry was the one that crossed a milestone, the celebrate
// toast stacks separately; we only undo the data, not the bloom timestamp
// (a first-bloom undo followed by a re-add won't re-celebrate — by design,
// since the user already saw the moment and the stamp is a one-shot).
const quickAddEntry = async (combo) => {
  const { id, note } = await addEntry(combo, { quiet: true })
  if (!id) return
  const summary = `${nameFor(combo.languageId)} · ${combo.type} · ${fmtMinutes(combo.hours * 60 + combo.minutes)}`
  toast.successWithAction(
    note ? `${summary} · ${note}` : summary,
    {
      label: 'Undo',
      onClick: async () => {
        await storageDeleteEntry(id)
        gardenPlots.afterEarning() // the undo recomputes that day's seeds server-side
        toast.show('Undone', 'success', 2000)
      },
    },
    5000
  )
}
// ── Word review + capture ────────────────────────────────────────────
// Hosted here (not in the Words tab) so the My Garden card can open them.
const showReview = ref(false)
const reviewScopeIds = ref([]) // empty = everything due
const vocabAdvancedIds = ref(new Set())
let advanceFlashTimer = null
onBeforeUnmount(() => clearTimeout(advanceFlashTimer))

function openReview(ids) {
  reviewScopeIds.value = Array.isArray(ids) ? ids : []
  showReview.value = true
}

async function onReviewClose(payload) {
  showReview.value = false
  reviewScopeIds.value = []
  // Words that grew a stage flash once in the Words list.
  const ids = payload?.advancedIds
  if (Array.isArray(ids) && ids.length) {
    vocabAdvancedIds.value = new Set(ids)
    clearTimeout(advanceFlashTimer)
    advanceFlashTimer = setTimeout(() => { vocabAdvancedIds.value = new Set() }, 2000)
  }
  await logReviewTime(payload?.studied)
}

// Reviewing is study: log the round's active time as a `vocabulary` session
// per language (see src/lib/reviewTime.js), through the normal add path so
// it waters the plot, keeps the streak, counts toward the weekly goal and
// earns seeds. One toast with Undo covers every language in the round.
async function logReviewTime(studied) {
  if (!Array.isArray(studied) || !studied.length) return
  const today = localDateStr(new Date())
  const added = []
  const notes = []
  for (const r of studied) {
    if (!(r?.minutes > 0)) continue
    const { id, note } = await addEntry(
      { languageId: r.languageId, type: 'vocabulary', hours: Math.floor(r.minutes / 60), minutes: r.minutes % 60, date: today, notes: 'Word review' },
      { quiet: true }
    )
    if (id) added.push({ id, languageId: r.languageId, minutes: r.minutes })
    if (note) notes.push(note)
  }
  if (!added.length) return
  const total = added.reduce((sum, a) => sum + a.minutes, 0)
  const where = added.map((a) => nameFor(a.languageId)).join(', ')
  const summary = `${where} · vocabulary · ${fmtMinutes(total)}`
  toast.successWithAction(
    [summary, ...notes].join(' · '),
    {
      label: 'Undo',
      onClick: async () => {
        for (const a of added) await storageDeleteEntry(a.id)
        gardenPlots.afterEarning() // the undo recomputes that day's seeds server-side
        toast.show('Undone', 'success', 2000)
      },
    },
    6000
  )
}

const captureOpen = ref(false)
const capturePresetLanguageId = ref(null)
// Set when capturing "a word from {title}": the word keeps the book as its
// source, which is what words-per-page counts.
const captureBook = ref(null)
function openCapture(languageId) {
  capturePresetLanguageId.value = typeof languageId === 'string' ? languageId : null
  captureBook.value = null
  captureOpen.value = true
}
function openBookCapture(book, language) {
  capturePresetLanguageId.value = language?.id ?? null
  captureBook.value = book
  captureOpen.value = true
}

const addLanguage = (language) => { storageAddLanguage(language) }
// Deleting a language removes the seeds its sessions earned (server
// triggers) and sends its plot's items to the tray, so re-read both.
const deleteLanguage = async (langId) => {
  await storageDeleteLanguage(langId)
  gardenPlots.afterEarning()
}
const updateLanguage = (data) => { const { id, ...updates } = data; storageUpdateLanguage(id, updates) }
const deleteEntry = (id) => { storageDeleteEntry(id) }
// Recent-sessions rows are display copies (tagged with `kind`, possibly a
// reading-progress row) — resolve back to the real stored entry so edit/delete
// never round-trip a stray field, and so a reading row (no matching entry)
// safely no-ops instead of opening a bogus editor.
const openEdit = (row) => {
  const entry = data.value.entries.find((e) => e.id === row.id)
  if (!entry) return
  editingEntry.value = entry
  editingVisible.value = true
}
const saveEdit = (entry) => { storageUpdateEntry(entry); editingVisible.value = false; editingEntry.value = null }

const confirmDeleteEntry = (row) => {
  const entry = data.value.entries.find((e) => e.id === row.id)
  if (!entry) return
  deleteTarget.value = entry
  showDeleteConfirm.value = true
}
const cancelDelete = () => { deleteTarget.value = null; showDeleteConfirm.value = false }
const executeDelete = () => { if (deleteTarget.value) storageDeleteEntry(deleteTarget.value.id); deleteTarget.value = null; showDeleteConfirm.value = false }

const getLanguageName = nameFor
const getLanguageColor = colorFor
</script>
