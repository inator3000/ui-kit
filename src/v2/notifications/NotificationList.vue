<template>
  <div ref="root" class="ik-notification-list">
    <!-- The title's row, with Mark all as read and the gear at its end in every
         state, so they never move. A phone's sheet has its own title (`title: ''`)
         and takes the two into its header (`actionsTo`). -->
    <div v-if="labels.title || hasActions" class="ik-notification-list__head" :hidden="!labels.title && !!actionsTo">
      <h2 v-if="labels.title" class="ik-notification-list__title">{{ labels.title }}</h2>
      <Teleport :to="actionsTo || 'body'" :disabled="!actionsTo" defer>
        <span v-if="hasActions" class="ik-notification-list__head-actions">
          <Button
            v-if="canMarkAll"
            size="small"
            variant="quiet"
            icon-only
            :aria-label="labels.markAllRead"
            :title="labels.markAllRead"
            @click="markAll"
          >
            <template #icon><component :is="icons.done" /></template>
          </Button>
          <Button
            v-if="settings"
            size="small"
            variant="quiet"
            icon-only
            :aria-label="labels.settings"
            :title="labels.settings"
            @click="emit('settings')"
          >
            <template #icon><component :is="icons.preferences" /></template>
          </Button>
        </span>
      </Teleport>
    </div>
    <!-- Unread and All on a row of their own, nothing else on it; the hairline under it ends the head. -->
    <div v-if="tabbed" class="ik-notification-list__head ik-notification-list__head--tabs">
      <TextTabs
        v-model="tab"
        class="ik-notification-list__tabs"
        :tabs="tabList"
        :panel-id="bodyId"
        :aria-label="tabsLabel || labels.title || 'Notifications'"
        hide-zero
      />
    </div>
    <div :id="bodyId" class="ik-notification-list__body" :role="tabbed ? 'tabpanel' : undefined">
      <!-- The newest rows could not be fetched: said above the rows, which stay. -->
      <InlineNotice v-if="inbox.error.value === 'newest'" tone="error">
        {{ labels.newerFailed }}
        <template #actions>
          <Button size="small" @click="refreshNewest()">{{ labels.retry }}</Button>
        </template>
      </InlineNotice>
      <InlineNotice v-if="inbox.error.value === 'load'" tone="error">
        {{ labels.loadFailed }}
        <template #actions>
          <Button size="small" @click="inbox.load()">{{ labels.retry }}</Button>
        </template>
      </InlineNotice>
      <!-- The rows' shape while rows are on their way to an empty view (the first
           page on opening, also over the last opening's rows, or an arrival),
           so the panel does not jump. -->
      <ul v-else-if="(inbox.loading.value || refreshing) && !shown.length" class="ik-notification-list__rows" role="status" :aria-label="labels.loading">
        <li v-for="n in 4" :key="n" class="ik-notification-list__row ik-notification-list__row--ghost" aria-hidden="true">
          <span class="ik-notification-list__tile" />
          <span class="ik-notification-list__text">
            <span class="ik-notification-list__bar" :style="{ width: `${[72, 54, 64, 46][n - 1]}%` }" />
            <span class="ik-notification-list__bar ik-notification-list__bar--thin" :style="{ width: `${[48, 60, 38, 52][n - 1]}%` }" />
          </span>
        </li>
      </ul>
      <!-- Unread with nothing unread: no button, the All tab is right above.
           Unread rows the server still has past the loaded pages are not "caught up": Show older follows. -->
      <EmptyState
        v-else-if="!shown.length && inbox.items.value.length && !olderUnread && unreadTotal <= loadedUnread"
        compact
        class="ik-notification-list__caught-up"
        :title="labels.caughtUp"
        :description="labels.caughtUpHint"
      >
        <template #icon><component :is="icons.done" /></template>
      </EmptyState>
      <!-- Unread counts more than the rows hold and nothing explains it (a row read
           elsewhere marked unread, say): said, with the first page again. -->
      <EmptyState
        v-else-if="!shown.length && inbox.items.value.length && !olderUnread && !inbox.error.value && !inbox.loading.value"
        compact
        class="ik-notification-list__not-shown"
        :title="labels.unreadNotShown"
      >
        <template #icon><component :is="icons.notifications" /></template>
        <template #actions>
          <Button size="small" @click="inbox.load()">{{ labels.reload }}</Button>
        </template>
      </EmptyState>
      <EmptyState v-else-if="!shown.length && !inbox.items.value.length" compact :title="labels.empty" :description="labels.emptyHint">
        <template #icon><component :is="icons.notifications" /></template>
      </EmptyState>
      <template v-else>
        <section v-for="group in groups" :key="group.key" class="ik-notification-list__group">
          <h3 class="ik-notification-list__day">{{ group.title }}</h3>
          <ul class="ik-notification-list__rows">
            <li
              v-for="item in group.items"
              :key="item.id"
              class="ik-notification-list__row"
              :class="{ 'ik-notification-list__row--unread': !item.read_at, 'ik-notification-list__row--withdrawn': !!item.withdrawn_at }"
            >
              <button
                type="button"
                class="ik-notification-list__open"
                @pointerenter="tip($event, item)"
                @focus="tip($event, item)"
                @click="emit('open', item)"
              >
                <span class="ik-notification-list__tile" aria-hidden="true">
                  <component :is="icons[iconOf(item)]" />
                </span>
                <span class="ik-notification-list__text">
                  <span class="ik-notification-list__line">
                    <span class="ik-notification-list__name">{{ item.title }}</span>
                    <time
                      class="ik-notification-list__age"
                      :datetime="item.created_at"
                      :title="`${notificationAge(item.created_at, now)} · ${formatDateTime(item.created_at)}`"
                    >{{ notificationAge(item.created_at, now, undefined, 'narrow') }}</time>
                  </span>
                  <!-- The body is cut, never the withdrawn state after it. -->
                  <span v-if="bodyOf(item) || item.withdrawn_at" class="ik-notification-list__sub">
                    <span v-if="bodyOf(item)" class="ik-notification-list__body-text">{{ bodyOf(item) }}</span>
                    <span v-if="item.withdrawn_at" class="ik-notification-list__state">{{ bodyOf(item) ? `· ${labels.withdrawn}` : labels.withdrawn }}</span>
                  </span>
                  <span v-if="!item.read_at" class="ik-notification-list__sr">, {{ labels.unreadState }}</span>
                </span>
              </button>
              <button
                type="button"
                class="ik-notification-list__mark"
                :aria-label="item.read_at ? labels.markUnread : labels.markRead"
                :title="item.read_at ? labels.markUnread : labels.markRead"
                @click="inbox.setRead(item, !item.read_at)"
              >
                <span class="ik-notification-list__dot" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </section>
      </template>
      <!-- An older page that failed: the rows shown stay, the notice and its retry follow them. -->
      <InlineNotice v-if="inbox.error.value === 'more'" tone="error">
        {{ labels.moreFailed }}
        <template #actions>
          <Button size="small" @click="inbox.loadMore()">{{ labels.retry }}</Button>
        </template>
      </InlineNotice>
      <div v-else-if="inbox.hasMore.value && (tab === 'all' || olderUnread)" class="ik-notification-list__more">
        <Button size="small" variant="soft" :loading="inbox.loading.value" @click="inbox.loadMore()">{{ labels.more }}</Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// The notifications behind the bell, newest first, under Today / Earlier.
// The title's row ends in Mark all as read (a ✓, there only while something
// is unread) and, with `settings`, a gear after it, in every state, so the
// gear never moves; `actionsTo` sends the two into a sheet's header instead.
// Under it, two tabs on a row of their own, Unread (the default) and All. A row:
// the event's glyph on a tile, the title on two lines at most (whole in the
// tooltip when cut), its age short ("12m ago", the long form in `title`) and
// one body line, another workspace's name after it (" · Office"). Pressing a
// row opens it (the owner marks it read and goes to its link); the dot at its
// end flips read and unread, and a row so marked read stays in Unread until
// the tab is opened again, so it can be undone. Mark all as read takes what
// is loaded, so one arriving meanwhile stays unread, and empties Unread to
// "All caught up".
import { formatDateTime } from '../datetime/format'
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import Button from '../components/Button.vue'
import EmptyState from '../components/EmptyState.vue'
import InlineNotice from '../components/InlineNotice.vue'
import TextTabs from '../components/TextTabs.vue'
import { icons, type IconName } from '../icons/icons'
import { notificationAge, type InboxNotification, type NotificationInbox } from './inbox'

export interface NotificationListLabels {
  /** The panel's heading; empty leaves its row out (a sheet that has its own). */
  title: string
  markAllRead: string
  markRead: string
  markUnread: string
  settings: string
  unread: string
  all: string
  /** Read out after an unread row's text. */
  unreadState: string
  today: string
  earlier: string
  empty: string
  emptyHint: string
  caughtUp: string
  caughtUpHint: string
  loading: string
  more: string
  retry: string
  loadFailed: string
  moreFailed: string
  /** The newest rows (one arrived while the panel was open) could not be fetched. */
  newerFailed: string
  /** Unread counts more than the loaded rows hold, with nothing left to fetch. */
  unreadNotShown: string
  /** Fetches the first page again (`unreadNotShown`). */
  reload: string
  /** After the body of a notification the application took back (`withdrawn_at`: an alarm that cleared). */
  withdrawn: string
}

const props = withDefaults(defineProps<{
  inbox: NotificationInbox
  /** A workspace's name by id, added to the body of a row of another workspace than the current one. */
  workspaces?: Record<string, string>
  currentWorkspace?: string | null
  labels?: Partial<NotificationListLabels>
  /** The clock rows are aged and put under Today / Earlier against (tests and previews pin it). */
  now?: Date
  /** Show the gear, which emits `settings`. */
  settings?: boolean
  /** A row's glyph by its event (`maintenance.due`) or the event's family (`maintenance`); the bell otherwise. */
  eventIcons?: Record<string, IconName>
  /** The tabs' accessible name when `labels.title` is empty (a sheet titling the panel itself); `labels.title` otherwise. */
  tabsLabel?: string
  /**
   * A selector of where ✓ and ⚙ go instead of the title's row: a sheet's
   * header that titles the panel itself (`Modal`'s `#header-actions`).
   */
  actionsTo?: string
}>(), {
  workspaces: () => ({}),
  currentWorkspace: null,
  labels: () => ({}),
  now: undefined,
  settings: false,
  eventIcons: () => ({}),
  tabsLabel: undefined,
  actionsTo: undefined,
})

/** `view`: the tab changed, and what the list holds with it. */
const emit = defineEmits<{ open: [item: InboxNotification], settings: [], view: [] }>()

const labels = computed<NotificationListLabels>(() => ({
  title: 'Notifications',
  markAllRead: 'Mark all as read',
  markRead: 'Mark as read',
  markUnread: 'Mark as unread',
  settings: 'Settings',
  unread: 'Unread',
  all: 'All',
  unreadState: 'unread',
  today: 'Today',
  earlier: 'Earlier',
  empty: 'No notifications',
  emptyHint: '',
  caughtUp: 'All caught up',
  caughtUpHint: 'Nothing unread.',
  loading: 'Loading the notifications',
  more: 'Show older',
  retry: 'Try again',
  loadFailed: 'The notifications could not be loaded',
  moreFailed: 'More notifications could not be loaded',
  newerFailed: 'New notifications could not be loaded',
  unreadNotShown: 'Some unread notifications are not shown',
  withdrawn: 'Resolved',
  reload: 'Reload',
  ...props.labels,
}))

const now = computed(() => props.now ?? new Date())
const tab = ref<'unread' | 'all'>('unread')
const bodyId = useId()
const root = useTemplateRef<HTMLElement>('root')

// Unread counts what the server says (the badge's number), not the rows
// loaded: older pages can hold unread ones the newest page does not.
const loadedUnread = computed(() => props.inbox.items.value.filter(item => !item.read_at).length)
const unreadTotal = computed(() => Math.max(props.inbox.unread.value, loadedUnread.value))
// Unread rows not loaded yet: Unread offers Show older instead of "All caught up".
const olderUnread = computed(() => tab.value === 'unread' && props.inbox.hasMore.value && unreadTotal.value > loadedUnread.value)
// The count rose past the loaded unread while the list is in view: a
// notification arrived, newer than the loaded rows, so the newest page is
// fetched and its new rows go on top (the older pages, the reader's place
// and a row held by its dot stay), rather than being looked for among the
// older ones. A rise during a load is answered once the load ends. (A
// phone's closed sheet keeps the list mounted but out of view; its next
// opening loads afresh.)
let risen = false
watch(() => [props.inbox.unread.value, props.inbox.loading.value] as const, ([count, busy], [before]) => {
  if (count > before) risen = true
  if (busy || !risen) return
  risen = false
  if (count <= loadedUnread.value) return
  const el = root.value
  if (!el || (typeof el.checkVisibility === 'function' && !el.checkVisibility())) return
  void refreshNewest()
})

// While the newest page is on its way an empty Unread shows the rows' shape,
// not a note about rows it is about to get.
const refreshing = ref(false)
async function refreshNewest() {
  const inbox = props.inbox
  refreshing.value = true
  try {
    await (inbox.refreshNewest ? inbox.refreshNewest() : inbox.load())
  } finally {
    refreshing.value = false
  }
}
const tabList = computed(() => [
  { value: 'unread' as const, label: labels.value.unread, count: unreadTotal.value },
  { value: 'all' as const, label: labels.value.all },
])
// ✓ while something loaded is unread; the gear for a listener. Both on the title's row.
const canMarkAll = computed(() => unreadTotal.value > 0 && props.inbox.items.value.length > 0)
const hasActions = computed(() => canMarkAll.value || props.settings)
// Tabs once there is something to filter (not over "No notifications").
const tabbed = computed(() => props.inbox.items.value.length > 0 || props.inbox.loading.value || !!props.inbox.error.value)

// Unread keeps a row marked read by its dot where it was (greyed, the dot
// to undo it) until the tab is opened again; Mark all as read empties it.
const held = ref(new Set<string>())
watch(() => props.inbox.items.value, (items) => {
  const unread = items.filter(item => !item.read_at && !held.value.has(item.id))
  if (unread.length) held.value = new Set([...held.value, ...unread.map(item => item.id)])
}, { immediate: true })
watch(tab, () => {
  held.value = new Set(props.inbox.items.value.filter(item => !item.read_at).map(item => item.id))
  emit('view')
})

// The ✓ goes with the unread: its focus moves to the open tab, not the page's body.
async function markAll(event: Event) {
  const focused = event.currentTarget === document.activeElement
  void props.inbox.markAllRead()
  held.value = new Set()
  if (!focused) return
  await nextTick()
  root.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus()
}

const shown = computed(() => props.inbox.items.value.filter(item =>
  tab.value === 'all' || !item.read_at || held.value.has(item.id)))

const groups = computed(() => {
  const day = new Date(now.value)
  day.setHours(0, 0, 0, 0)
  const today = shown.value.filter(item => new Date(item.created_at) >= day)
  const earlier = shown.value.filter(item => new Date(item.created_at) < day)
  return [
    { key: 'today', title: labels.value.today, items: today },
    { key: 'earlier', title: labels.value.earlier, items: earlier },
  ].filter(group => group.items.length)
})

// A title or body cut short is whole in the row's tooltip.
function tip(event: Event, item: InboxNotification) {
  const row = event.currentTarget as HTMLElement
  const cut = (el: Element | null) => !!el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
  if (cut(row.querySelector('.ik-notification-list__name')) || cut(row.querySelector('.ik-notification-list__body-text'))) {
    row.title = [item.title, [bodyOf(item), item.withdrawn_at ? labels.value.withdrawn : ''].filter(Boolean).join(' · ')].filter(Boolean).join('\n')
  } else row.removeAttribute('title')
}

function iconOf(item: InboxNotification): IconName {
  return props.eventIcons[item.event] ?? props.eventIcons[item.event.split('.')[0]] ?? 'notifications'
}

function workspaceName(item: InboxNotification): string {
  if (!item.workspace_id || item.workspace_id === props.currentWorkspace) return ''
  return props.workspaces[item.workspace_id] ?? ''
}

function bodyOf(item: InboxNotification): string {
  return [item.body, workspaceName(item)].filter(Boolean).join(' · ')
}
</script>

<style scoped>
/* Its width is the panel's: a row's one-line title does not widen a sheet. */
.ik-notification-list {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  contain: inline-size;
}

.ik-notification-list__head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  padding: 0 0 6px 8px;
}

.ik-notification-list__head[hidden] {
  display: none;
}

.ik-notification-list__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

/* The tabs' row closes the head: a hairline under it, the open tab's
   underline standing on that line. */
.ik-notification-list__head--tabs {
  align-items: flex-end;
  min-height: 0;
  margin-bottom: 4px;
  padding-bottom: 0;
  border-bottom: 1px solid var(--color-border);
}

.ik-notification-list__tabs {
  flex: 0 1 auto;
  min-width: 0;
  margin: 0 0 -1px;
}

.ik-notification-list__head-actions {
  display: inline-flex;
  align-self: center;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}

.ik-notification-list__body {
  flex: 1 1 auto;
  min-height: 0;
}

/* The day a light label on the rows' inset, no band. */
.ik-notification-list__day {
  margin: 0;
  padding: 14px 8px 4px;
  color: var(--color-text-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 16px;
}

.ik-notification-list__group:first-child > .ik-notification-list__day {
  padding-top: 10px;
}

.ik-notification-list__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ik-notification-list__row {
  position: relative;
  display: flex;
  align-items: flex-start;
  border-radius: 8px;
}

.ik-notification-list__row + .ik-notification-list__row {
  margin-top: 2px;
}

.ik-notification-list__row:not(.ik-notification-list__row--ghost):hover {
  background: color-mix(in srgb, var(--color-text) 6%, transparent);
}

.ik-notification-list__open {
  appearance: none;
  display: flex;
  flex: 1 1 auto;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  padding: 8px 4px 8px 8px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.ik-notification-list__open:focus-visible,
.ik-notification-list__mark:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
  border-radius: 8px;
}

/* The event's glyph on a round tile, brand-tinted while unread. */
.ik-notification-list__tile {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-text) 8%, transparent);
  color: var(--color-text-muted);
}

.ik-notification-list__tile > svg {
  width: 16px;
  height: 16px;
}

.ik-notification-list__row--unread .ik-notification-list__tile {
  background: color-mix(in srgb, var(--color-brand, var(--color-text)) 16%, transparent);
  color: var(--color-brand, var(--color-text-strong));
}

.ik-notification-list__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ik-notification-list__line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

/* The title on two lines at most. */
.ik-notification-list__name {
  display: -webkit-box;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 20px;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

/* Taken back (an alarm that cleared): the tile fades; the body line says so. */
.ik-notification-list__row--withdrawn .ik-notification-list__tile {
  opacity: 0.55;
}

.ik-notification-list__row--unread .ik-notification-list__name {
  color: var(--color-text-strong);
  font-weight: 600;
}

.ik-notification-list__age {
  flex: none;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}

/* The body on one line. */
.ik-notification-list__sub {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}

.ik-notification-list__body-text {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-notification-list__state {
  flex: none;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 18px;
  white-space: nowrap;
}

.ik-notification-list__mark {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 36px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

/* The dot: filled while unread; a ring on a read row's hover (or always on touch). */
.ik-notification-list__dot {
  width: 8px;
  height: 8px;
  box-sizing: border-box;
  border: 1.5px solid var(--color-text-dim);
  border-radius: 50%;
  opacity: 0;
  transition: opacity 120ms;
}

.ik-notification-list__row:hover .ik-notification-list__dot,
.ik-notification-list__mark:focus-visible .ik-notification-list__dot {
  opacity: 1;
}

.ik-notification-list__row--unread .ik-notification-list__dot {
  border-color: var(--color-brand, var(--color-text));
  background: var(--color-brand, var(--color-text));
  opacity: 1;
}

/* Loading: the rows' shape, pulsing. */
.ik-notification-list__row--ghost .ik-notification-list__tile,
.ik-notification-list__bar {
  background: color-mix(in srgb, var(--color-text) 9%, transparent);
  animation: ik-notification-list-pulse 1.2s ease-in-out infinite;
}

.ik-notification-list__row--ghost {
  gap: 10px;
  padding: 10px 8px;
}

.ik-notification-list__row--ghost .ik-notification-list__text {
  gap: 8px;
  padding-top: 3px;
}

.ik-notification-list__bar {
  display: block;
  height: 10px;
  border-radius: 5px;
}

.ik-notification-list__bar--thin {
  height: 8px;
}

@keyframes ik-notification-list-pulse {
  50% { opacity: .5; }
}

.ik-notification-list__more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}

.ik-notification-list__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (hover: none) {
  .ik-notification-list__dot {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ik-notification-list__row--ghost .ik-notification-list__tile,
  .ik-notification-list__bar {
    animation: none;
  }
}
</style>
