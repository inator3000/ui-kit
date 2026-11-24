<template>
  <span ref="root" class="ik-notification-bell" @keydown.esc="onEscape">
    <button
      ref="button"
      type="button"
      class="ik-notification-bell__button"
      :aria-label="buttonLabel"
      :title="buttonLabel"
      :aria-expanded="shown"
      :aria-controls="shown && !phone ? panelId : undefined"
      aria-haspopup="dialog"
      @click="shown ? close(true) : open()"
    >
      <component :is="icons.notifications" class="ik-notification-bell__glyph" />
      <span v-if="badge" class="ik-notification-bell__badge" aria-hidden="true">{{ badge }}</span>
    </button>
    <!-- No ×: Escape and a press outside close it, as the account menu. -->
    <div
      v-if="shown && !phone"
      :id="panelId"
      ref="popover"
      class="ik-popup ik-notification-bell__panel"
      popover="manual"
      role="dialog"
      :aria-label="title"
    >
      <NotificationList
        :inbox="inbox"
        :workspaces="workspaces"
        :current-workspace="currentWorkspace"
        :labels="labels"
        :now="now"
        :settings="!!onSettings"
        :event-icons="eventIcons"
        @open="pick"
        @settings="settings"
        @view="replace"
      />
    </div>
    <!-- The phone: the kit's bottom sheet, its title, ✓ and ⚙, then × last (a swipe down and the backdrop close it too). -->
    <Modal
      v-if="phone"
      :show="shown"
      :title="title"
      size="narrow"
      initial-focus="dialog"
      @update:show="value => !value && close(true)"
    >
      <template #header-actions>
        <span :id="sheetActionsId" class="ik-notification-bell__sheet-actions" />
      </template>
      <!-- Keyed by the opening: the sheet stays mounted while closed, so each opening starts on Unread afresh. -->
      <NotificationList
        :key="openings"
        class="ik-notification-bell__sheet"
        :tabs-label="title"
        :actions-to="`[id='${sheetActionsId}']`"
        :inbox="inbox"
        :workspaces="workspaces"
        :current-workspace="currentWorkspace"
        :labels="{ ...labels, title: '' }"
        :now="now"
        :settings="!!onSettings"
        :event-icons="eventIcons"
        @open="pick"
        @settings="settings"
      />
    </Modal>
  </span>
</template>

<script setup lang="ts">
// The bell of the app shell (AppScaffold's `#actions`, beside Search at the
// sidebar's top): the unread count on it (`9+` past nine), and the
// notifications behind it (NotificationList: Unread / All). On a desktop a
// popover under the bell with no × (Escape and a press outside close it and
// give the bell its focus back), on a phone the kit's bottom sheet with its
// title and ×. Opening it loads the newest page; pressing a row marks it
// read, closes the panel and goes to the row's link. Escape also closes it
// once the focused control went away under it (Retry, Show older) and focus
// fell to the page's body. A `@settings` listener adds the gear, which closes
// the panel and emits `settings`. The panel is placed again when its rows
// arrive or the tab changes, so it is never left at an older height.
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { icons } from '../icons/icons'
import Modal from '../components/Modal.vue'
import type { IconName } from '../icons/icons'
import NotificationList, { type NotificationListLabels } from './NotificationList.vue'
import { unreadBadge, type InboxNotification, type NotificationInbox } from './inbox'
import '../styles/popup.css'

const props = withDefaults(defineProps<{
  inbox: NotificationInbox
  workspaces?: Record<string, string>
  currentWorkspace?: string | null
  labels?: Partial<NotificationListLabels>
  now?: Date
  /** A row's glyph by its event or the event's family (NotificationList's `eventIcons`). */
  eventIcons?: Record<string, IconName>
  /** `@settings`: the gear in the panel's head, after which the panel closes. Without it, no gear. */
  onSettings?: () => void
}>(), {
  workspaces: () => ({}),
  currentWorkspace: null,
  labels: () => ({}),
  now: undefined,
  eventIcons: () => ({}),
  onSettings: undefined,
})

const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const shown = ref(false)
const openings = ref(0)
const panelId = useId()
const sheetActionsId = `${useId()}-actions`
const root = useTemplateRef<HTMLElement>('root')
const button = useTemplateRef<HTMLButtonElement>('button')
const popover = useTemplateRef<HTMLElement>('popover')

const title = computed(() => props.labels.title ?? 'Notifications')
const badge = computed(() => unreadBadge(props.inbox.unread.value))
const buttonLabel = computed(() => {
  const count = props.inbox.unread.value
  return count > 0 ? `${title.value}, ${count} unread` : title.value
})

const anchored = useAnchoredPopover({
  anchor: () => button.value,
  popover,
  align: 'end',
  minHeight: 160,
  inside: () => [root.value],
  onDismiss: () => close(false),
})

// The rows came (or more of them): the panel grows, so it is placed again
// with the room it now needs.
watch(
  () => [props.inbox.items.value.length, props.inbox.loading.value, props.inbox.error.value] as const,
  async () => {
    if (!shown.value || phone.value) return
    await nextTick()
    anchored.place()
  },
)

async function open() {
  openings.value += 1
  shown.value = true
  void props.inbox.load()
  if (phone.value) return
  await nextTick()
  anchored.show()
}

// The tab changed what the panel holds: placed (and capped) again for it.
async function replace() {
  if (!shown.value || phone.value) return
  await nextTick()
  anchored.place()
}

function close(refocus: boolean) {
  if (!shown.value) return
  if (!phone.value) anchored.hide()
  shown.value = false
  if (refocus) button.value?.focus()
}

// A control that removes itself (Mark all as read) drops focus on <body>,
// where the root's own Escape never hears it: the document listens while
// the popover is shown.
function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return
  const target = event.target
  if (target !== document.body && target !== document.documentElement) return
  onEscape(event)
}

watch(
  () => shown.value && !phone.value,
  (listening) => {
    if (typeof document === 'undefined') return
    if (listening) document.addEventListener('keydown', onDocumentKeydown)
    else document.removeEventListener('keydown', onDocumentKeydown)
  },
)
onBeforeUnmount(() => {
  if (typeof document !== 'undefined') document.removeEventListener('keydown', onDocumentKeydown)
})

function onEscape(event: KeyboardEvent) {
  if (!shown.value || phone.value) return
  event.stopPropagation()
  close(true)
}

function pick(item: InboxNotification) {
  close(false)
  void props.inbox.open(item)
}

function settings() {
  close(false)
  props.onSettings?.()
}
</script>

<style scoped>
.ik-notification-bell {
  position: relative;
  display: inline-flex;
}

.ik-notification-bell__button {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.ik-notification-bell__button:hover,
.ik-notification-bell__button[aria-expanded='true'] {
  background: color-mix(in srgb, var(--color-text) 8%, transparent);
  color: var(--color-text-strong);
}

.ik-notification-bell__button:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: 0;
}

.ik-notification-bell__glyph {
  width: 18px;
  height: 18px;
}

.ik-notification-bell__badge {
  position: absolute;
  top: 1px;
  right: 0;
  min-width: 16px;
  height: 16px;
  box-sizing: border-box;
  padding: 0 4px;
  border: 2px solid var(--ik-app-chrome, var(--color-surface-1, transparent));
  border-radius: 8px;
  background: var(--color-brand, var(--color-danger));
  /* Dark on the brand, as a primary button's label: white on the orange
     reads at 2.6:1, near-black at about 7:1. */
  color: var(--color-brand-fg, #1a1207);
  font-size: 10px;
  font-weight: 700;
  line-height: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

/* The head stays, the rows scroll under it. */
.ik-notification-bell__panel {
  width: min(420px, calc(100vw - 24px));
  max-height: min(520px, calc(100vh - 80px));
  padding: 10px 6px 8px;
}

.ik-notification-bell__panel:popover-open {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ik-notification-bell__panel > .ik-notification-list {
  flex: 1 1 auto;
}

.ik-notification-bell__panel :deep(.ik-notification-list__body) {
  overflow-y: auto;
  overscroll-behavior: contain;
}

.ik-notification-bell__sheet-actions {
  display: contents;
}

.ik-notification-bell__sheet {
  margin: -4px -8px 0;
}
</style>

<style>
/* Beside Search at the sidebar's top the bell is Search's height (34px). */
.ik-app__actions--search .ik-notification-bell__button {
  width: 34px;
  height: 34px;
}

/* In the phone's top bar the bell is one of its buttons: 36px with a 22px
   glyph, as the search and the ☰ (unscoped: the bar is the shell's). */
.ik-app__actions--bar .ik-notification-bell__button {
  width: 36px;
  height: 36px;
}

.ik-app__actions--bar .ik-notification-bell__glyph {
  width: 22px;
  height: 22px;
}
</style>
