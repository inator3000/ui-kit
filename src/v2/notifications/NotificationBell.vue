<template>
  <span ref="root" class="ik-notification-bell" @keydown.esc="onEscape">
    <button
      ref="button"
      type="button"
      class="ik-notification-bell__button"
      :aria-label="buttonLabel"
      :aria-expanded="shown"
      :aria-controls="shown && !phone ? panelId : undefined"
      aria-haspopup="dialog"
      @click="shown ? close(true) : open()"
    >
      <component :is="icons.notifications" class="ik-notification-bell__glyph" />
      <span v-if="badge" class="ik-notification-bell__badge" aria-hidden="true">{{ badge }}</span>
    </button>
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
        @open="pick"
      />
    </div>
    <Modal v-if="phone" :show="shown" :title="title" size="narrow" @update:show="value => !value && close(true)">
      <NotificationList
        class="ik-notification-bell__sheet"
        :inbox="inbox"
        :workspaces="workspaces"
        :current-workspace="currentWorkspace"
        :labels="{ ...labels, title: '' }"
        :now="now"
        @open="pick"
      />
    </Modal>
  </span>
</template>

<script setup lang="ts">
// The bell of the app shell (AppScaffold's `#actions`): the unread count
// on it (`9+` past nine), and the notifications behind it. On a desktop a
// popover under the bell, on a phone the kit's bottom sheet. Opening it
// loads the newest page; pressing a row marks it read, closes the panel and
// goes to the row's link. Escape and a press outside close it, Escape also
// once the focused control went away under it (Mark all as read, Retry,
// Show older) and focus fell to the page's body. The panel is
// placed again when its rows arrive, so it is never left at the loading
// state's height.
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { icons } from '../icons/icons'
import Modal from '../components/Modal.vue'
import NotificationList, { type NotificationListLabels } from './NotificationList.vue'
import { unreadBadge, type InboxNotification, type NotificationInbox } from './inbox'
import '../styles/popup.css'

const props = withDefaults(defineProps<{
  inbox: NotificationInbox
  workspaces?: Record<string, string>
  currentWorkspace?: string | null
  labels?: Partial<NotificationListLabels>
  now?: Date
}>(), {
  workspaces: () => ({}),
  currentWorkspace: null,
  labels: () => ({}),
  now: undefined,
})

const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const shown = ref(false)
const panelId = useId()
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
  shown.value = true
  void props.inbox.load()
  if (phone.value) return
  await nextTick()
  anchored.show()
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
  color: var(--color-on-brand, #fff);
  font-size: 10px;
  font-weight: 700;
  line-height: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.ik-notification-bell__panel {
  width: min(380px, calc(100vw - 24px));
  max-height: min(520px, calc(100vh - 80px));
  padding: 10px 6px 8px;
}

.ik-notification-bell__sheet {
  margin: -4px -8px 0;
}
</style>

<style>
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
