<template>
  <div
    ref="root"
    class="ik-app-account"
    :class="{ 'ik-app-account--collapsed': collapsed, 'ik-app-account--open': shown }"
    @focusout="onFocusout"
  >
    <button
      ref="trigger"
      type="button"
      class="ik-app-account__block"
      aria-haspopup="menu"
      :aria-expanded="shown"
      :aria-controls="menuId"
      :title="collapsed || cut ? summary : undefined"
      @pointerenter="cut = isCut(primary)"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span v-if="workspace" class="ik-app-account__badge" aria-hidden="true">
        {{ initialOf(workspace.name) }}<WorkspaceAvatar v-if="workspace.avatar" class="ik-app-account__picture" :name="initialOf(workspace.name)" tone="brand" :url="workspace.avatar" :size="28" /><span v-if="flags" class="ik-app-account__dot" />
      </span>
      <span v-else class="ik-app-account__avatar" aria-hidden="true">
        <AccountAvatar v-if="account.avatar" class="ik-app-account__picture" :name="initialOf(account.name)" tone="brand" :url="account.avatar" :size="28" />
        <template v-else>{{ initialOf(account.name) }}</template><span v-if="flags" class="ik-app-account__dot" />
      </span>
      <span class="ik-app-account__text">
        <span ref="primary" class="ik-app-account__primary">{{ workspace ? workspace.name : account.name }}</span>
        <span v-if="secondary" class="ik-app-account__secondary">{{ secondary }}</span>
        <span v-if="flags" class="ik-app-account__flags">{{ flags }}</span>
      </span>
      <span class="ik-app-account__chevron" aria-hidden="true">
        <svg viewBox="0 0 16 16"><path d="M5 6l3-3 3 3M5 10l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </span>
    </button>
    <div
      ref="popover"
      class="ik-popup ik-action-menu__menu ik-app-account__menu"
      popover="manual"
    >
      <div class="ik-app-account__who">
        <span class="ik-app-account__avatar" aria-hidden="true">
          <AccountAvatar v-if="account.avatar" class="ik-app-account__picture" :name="initialOf(account.name)" tone="brand" :url="account.avatar" :size="28" />
          <template v-else>{{ initialOf(account.name) }}</template>
        </span>
        <span class="ik-app-account__text">
          <span class="ik-app-account__primary">{{ account.name }}</span>
          <span v-if="account.subtitle" class="ik-app-account__secondary">{{ account.subtitle }}</span>
        </span>
      </div>
      <template v-if="rows.length">
        <div class="ik-action-menu__divider" role="presentation" />
        <ActionMenuList
          :id="menuId"
          ref="list"
          :rows="rows"
          :region="region"
          :label="menuLabel"
          :pointer="byPointer"
          @choose="choose"
          @close="close(true)"
          @keyboard="byPointer = false"
        />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
// The account block at the foot of the scaffold's sidebar and of the
// phone's drawer: who is signed in, in which workspace, and a menu of the
// rest (`AppScaffold`'s `account`). A bordered block on the first surface,
// 52px tall, a 10px radius: the workspace's badge (a 28px square on a 7px
// radius, its initial in the brand colour on the brand's tint, or its
// picture: `workspaces[].avatar`, loaded as the user's is) and two
// lines, the workspace's name (strong) over the user's (muted), a ↕ at the
// end. With no workspace the user's avatar instead (a 28px circle, the
// initial on the tint, or the picture: `account.avatar`, loaded through
// `provideAccountAvatars`) and the name, over `subtitle` when given. An entry
// with a badge (an unread count on Settings) puts a dot on the badge or
// avatar, as on a collapsed nav row's icon, and its label and count into
// the button's name (out of sight); the count is on its row in the menu. A
// group's own badge is not shown: in the menu a group is a heading over
// its entries, and their badges count.
// `collapsed` (the 64px sidebar): the badge or avatar alone, centred in a
// 36px button, the words out of sight (still the button's name) and its
// title. A name too long for the open block is cut with an ellipsis and
// the same title says it whole.
//
// The block is a button that opens a menu, `ActionMenu`'s: a popover of the
// kit's list panel (`popup.css`) on the top layer, placed by
// `useAnchoredPopover` above the block from its left edge (beside it, its
// foot on the button's, from the collapsed sidebar's edge), 240px at the
// least. In
// it: the user (the avatar, the name, `subtitle` under it; the workspace is
// not said twice), a line, the workspaces under a heading (`workspacesLabel`)
// with a check on the active one (`menuitemradio`, only with two or more,
// or with `workspaceEntries`: "New workspace", "Manage workspaces" under
// them, links and actions as the entries below), a line, then `entries`, the scaffold's `bottomNav` (a route a link, an
// action a button, its badge at the row's end; a group's entries under its
// heading; Sign out, `__logout`, under a line of its own). The keyboard is
// `ActionMenu`'s: Enter, Space or ArrowDown on the block open it with the
// first item focused (ArrowUp the last; the arrows only with the focus from
// the keyboard, see `focusedByKeyboard`), arrows wrap, Escape closes it and
// puts focus back on the block, Tab closes it and moves on; a press outside
// closes it. Choosing closes it first (focus back on the block), follows a
// link inside the click, and then reports: `selectWorkspace` with the id,
// `action` with an action's entry, `navigated` once a route was followed.
// In the phone's drawer it is the same popover, not a sheet: the drawer is
// the phone's sheet already, and the menu stands over its foot.
// More than `WORKSPACE_ROWS` workspaces scroll on their own, 7½ rows high
// so the cut row says there is more, and the menu opens with the current
// one in view; "Manage workspaces", Settings and Sign out stay under them.
// In a short window the list gives way first, down to 2½ rows.
import { computed, markRaw, nextTick, h, ref, useId, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { focusedByKeyboard, lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { isCut } from '../cutTitle'
import AccountAvatar from '../avatars/AccountAvatar.vue'
import WorkspaceAvatar from '../avatars/WorkspaceAvatar.vue'
import ActionMenuList from './ActionMenuList.vue'
import { actionMenuRows, type ActionMenuItem, type ActionMenuOption, type ActionMenuRow } from './actionMenu'
import { initialOf, type AppAccount, type AppWorkspace } from '../shell/account'
import { navBadge as badgeOf, type NavEntry, type NavItem } from '../shell/nav'
import '../styles/popup.css'

const props = withDefaults(defineProps<{
  account: AppAccount
  workspaces?: readonly AppWorkspace[]
  activeWorkspace?: string | number
  /** The scaffold's `bottomNav`: Settings, Sign out. */
  entries?: readonly NavEntry[]
  /**
   * Rows at the end of the workspaces' group, under the workspaces: "New
   * workspace" (an action), "Manage workspaces" (a route). With them the
   * group is shown for a single workspace too.
   */
  workspaceEntries?: readonly NavEntry[]
  collapsed?: boolean
  /** The menu's name. */
  menuLabel?: string
  /** The heading over the workspaces. */
  workspacesLabel?: string
}>(), {
  workspaces: () => [],
  activeWorkspace: undefined,
  entries: () => [],
  workspaceEntries: () => [],
  collapsed: false,
  menuLabel: 'Account',
  workspacesLabel: 'Workspaces',
})

const emit = defineEmits<{
  selectWorkspace: [id: string | number]
  /** An action entry was chosen (`__logout`). */
  action: [item: NavItem]
  /** A route entry was chosen and followed. */
  navigated: [item: NavItem]
}>()

// Optional: outside an application's router a route entry is a button that
// only closes the menu (a `RouterLink` needs one).
const router = useRouter() as ReturnType<typeof useRouter> | undefined

const SIGN_OUT_KEY = '__logout'

const menuId = useId()
const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const primary = useTemplateRef<HTMLElement>('primary')
// The name on the block cut short (a long workspace name): the tooltip says it whole, as the collapsed block's does.
const cut = ref(false)
const popover = useTemplateRef<HTMLElement>('popover')
const list = useTemplateRef<InstanceType<typeof ActionMenuList>>('list')

const workspace = computed(() => (props.activeWorkspace === undefined
  ? undefined
  : props.workspaces.find(candidate => candidate.id === props.activeWorkspace)))
const secondary = computed(() => (workspace.value ? props.account.name : props.account.subtitle))
const summary = computed(() => [workspace.value?.name, props.account.name].filter(Boolean).join(' · '))

// A workspace's row: its badge, smaller, where a glyph stands; its picture over it when it has one.
function workspaceIcon(one: AppWorkspace) {
  return markRaw({
    render: () => h('span', { class: 'ik-app-account__badge ik-app-account__badge--row' }, [
      initialOf(one.name),
      one.avatar ? h(WorkspaceAvatar, { class: 'ik-app-account__picture', name: initialOf(one.name), tone: 'brand', url: one.avatar, size: 18 }) : null,
    ]),
  })
}

// The menu's rows with a badge, as their names read ("Settings 2"): the
// dot on the closed block, and its words in the block's name. A group's
// own badge is left out, as in the menu.
const flags = computed(() => {
  const named = (entries: readonly NavEntry[]): string[] => entries.flatMap((entry) => {
    if (entry.type === 'divider') return []
    if (entry.children) return named(entry.children)
    const badge = badgeOf(entry)
    return badge ? [`${entry.label} ${badge}`] : []
  })
  return named([...props.workspaceEntries, ...props.entries]).join(', ')
})

function entryOptions(entries: readonly NavEntry[]): ActionMenuItem[] {
  return entries.flatMap((entry): ActionMenuItem[] => {
    if (entry.type === 'divider') return []
    if (entry.children) return entryOptions(entry.children)
    const route = entry.key.startsWith('/')
    return [{
      key: entry.key,
      label: entry.label,
      icon: entry.icon ?? undefined,
      badge: badgeOf(entry) || undefined,
      to: route && router ? entry.key : undefined,
      onSelect: () => (route ? emit('navigated', entry) : emit('action', entry)),
    }]
  })
}

const options = computed(() => {
  const sections: ActionMenuOption[][] = []
  if (props.workspaces.length > 1 || props.workspaceEntries.length) {
    sections.push([{
      type: 'group',
      key: 'workspaces',
      label: props.workspacesLabel,
      children: [...props.workspaces.map(candidate => ({
        key: String(candidate.id),
        label: candidate.name,
        icon: workspaceIcon(candidate),
        checked: candidate.id === props.activeWorkspace,
        // The one in use is no choice: nothing to report.
        onSelect: () => { if (candidate.id !== props.activeWorkspace) emit('selectWorkspace', candidate.id) },
      })), ...entryOptions(props.workspaceEntries)],
    }])
  }
  // A divider stays where the application put it, drawn once and never at
  // the ends; a group is its heading over its entries. Sign out
  // (`__logout`) is a group of its own: a line above it and, when an entry
  // follows, below it, one line where the application drew its own.
  const entries: ActionMenuOption[] = []
  props.entries.forEach((entry, at) => {
    const line = (where: string) => {
      if (entries.length && entries.at(-1)?.type !== 'divider') entries.push({ type: 'divider', key: `divider-${at}${where}` })
    }
    if (entry.type === 'divider') return line('')
    if (entry.children) {
      entries.push({ type: 'group', key: entry.key, label: entry.label, children: entryOptions(entry.children) })
      return
    }
    const signOut = entry.key === SIGN_OUT_KEY
    if (signOut) line('-above')
    entries.push(...entryOptions([entry]))
    if (signOut && at < props.entries.length - 1) line('-below')
  })
  if (entries.at(-1)?.type === 'divider') entries.pop()
  if (entries.length) sections.push(entries)
  return sections.flatMap((section, at): ActionMenuOption[] => (at ? [{ type: 'divider', key: `section-${at}` }, ...section] : section))
})
const rows = computed(() => actionMenuRows(options.value))

// The rows the workspace list shows before it scrolls (the CSS's
// `--ik-app-account-rows`); a list longer than its whole rows scrolls.
const WORKSPACE_ROWS = 7.5
const workspaceRow = (id: string | number) => `workspaces/${String(id)}`
const region = computed(() => (props.workspaces.length > Math.floor(WORKSPACE_ROWS)
  ? props.workspaces.map(candidate => workspaceRow(candidate.id))
  : []))

/** Whether the menu is open. */
const shown = ref(false)
// Opened with a click and no key pressed in it since: no ring on the focused row.
const byPointer = ref(false)
// What opened the menu, a pointer or the keyboard: the focus goes back to the block as it came.
let openedBy: InputModality | null = null

const anchored = useAnchoredPopover({
  anchor: () => (props.collapsed ? root.value : trigger.value),
  popover,
  align: 'start',
  minHeight: 2 * 34 + 12,
  inside: () => [root.value],
  beside: () => props.collapsed,
  onDismiss: () => close(),
})

function open(last = false, pointer = false) {
  if (shown.value) return
  byPointer.value = pointer
  openedBy = lastInputModality()
  shown.value = true
  void nextTick(() => {
    if (!shown.value) return
    anchored.show()
    if (last) list.value?.focusLast()
    else list.value?.focusFirst()
    if (props.activeWorkspace !== undefined) list.value?.revealInRegion(workspaceRow(props.activeWorkspace))
  })
}

/** Closes the menu; `refocus` puts focus back on the block (a keyboard close, a choice). */
function close(refocus = false) {
  if (!shown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  shown.value = false
  anchored.hide()
  if (refocus && trigger.value) returnFocus(trigger.value, quiet)
}

// A click from a pointer has a count (`detail`); one the keyboard makes has none.
function toggle(event: MouseEvent) {
  if (shown.value) close(true)
  else open(false, event.detail > 0)
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    // The focus a pointer left on the block (a click, a dialog it opened
    // closed): the arrow is the page's. Enter and Space still open it.
    if (!shown.value && trigger.value && !focusedByKeyboard(trigger.value)) return
    event.preventDefault()
    byPointer.value = false
    if (!shown.value) open(event.key === 'ArrowUp')
    else if (event.key === 'ArrowDown') list.value?.focusFirst()
    else list.value?.focusLast()
  } else if (event.key === 'Escape' && shown.value) {
    // Not the drawer's Escape as well.
    event.preventDefault()
    event.stopPropagation()
    close(true)
  }
}

function onFocusout(event: FocusEvent) {
  const to = event.relatedTarget as Node | null
  if (!to || root.value?.contains(to)) return
  close()
}

// As `ActionMenu`'s: closed first, the route followed inside the click,
// the report a tick later.
function choose(row: Extract<ActionMenuRow, { kind: 'item' }>, navigate?: () => void) {
  close(true)
  navigate?.()
  void nextTick(() => row.item.onSelect?.(row.item))
}
</script>

<style>
.ik-app-account {
  position: relative;
  flex: none;
  padding: 8px 10px;
}

/* The block: a nav row's surface, bordered, 52px. */
.ik-app-account__block {
  appearance: none;
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 52px;
  margin: 0;
  padding: 0 10px;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  background: var(--color-surface-1);
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  outline: none;
  transition: background-color .15s ease;
  -webkit-tap-highlight-color: transparent;
}

.ik-app-account--open .ik-app-account__block {
  background: var(--color-surface-2);
}

@media (hover: hover) and (pointer: fine) {
  .ik-app-account__block:hover {
    background: var(--color-surface-2);
  }
}

.ik-app-account__block:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

/* The workspace's badge and the user's avatar: 28px, the initial in the
   brand colour on its tint. */
.ik-app-account__badge,
.ik-app-account__avatar {
  box-sizing: border-box;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 14%, var(--color-surface-1));
  color: var(--color-brand, var(--color-text-strong));
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  user-select: none;
}

.ik-app-account__badge {
  border: 1px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 30%, transparent);
  border-radius: 7px;
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
}

.ik-app-account__avatar {
  border-radius: 50%;
}

/* With the user's picture the initial's disc is not drawn under it: only
   the avatar's own frame shows. */
.ik-app-account__avatar:has(> .ik-avatar) {
  background: none;
}

/* The user's picture (`account.avatar`) over the initial's circle. */
.ik-app-account__picture {
  position: absolute;
  inset: 0;
}

.ik-app-account__badge,
.ik-app-account__avatar {
  position: relative;
}

/* The workspace's picture (`avatar`) over its badge's initial, the badge's
   border and corners included. */
.ik-app-account__badge > .ik-app-account__picture {
  inset: -1px;
  border-radius: inherit;
}

/* An entry of the menu has a badge: a dot on the badge or avatar. */
.ik-app-account__dot {
  position: absolute;
  top: -3px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-brand, var(--color-text-muted));
  box-shadow: 0 0 0 2px var(--ik-app-chrome, var(--color-surface-1));
}

/* In a workspace's row of the menu: 18px, where a glyph stands. */
.ik-app-account__badge--row {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  font-size: 10.5px;
}

.ik-app-account__text {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.ik-app-account__primary,
.ik-app-account__secondary {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-app-account__primary {
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 500;
}

.ik-app-account__secondary {
  color: var(--color-text-muted);
  font-size: 12px;
}

.ik-app-account__chevron {
  display: inline-flex;
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--color-text-muted);
}

.ik-app-account__chevron > svg {
  width: 100%;
  height: 100%;
}

/* Collapsed: the badge or avatar alone, centred, the words still its name.
   The room above and below is margin, so the box the menu stands beside
   is the sidebar's width and the button's height: its foot the button's. */
.ik-app-account--collapsed {
  display: flex;
  justify-content: center;
  margin: 8px 0;
  padding: 0;
}

.ik-app-account--collapsed .ik-app-account__block {
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border-color: transparent;
  border-radius: 8px;
  background: transparent;
}

.ik-app-account--collapsed .ik-app-account__block:hover,
.ik-app-account--collapsed.ik-app-account--open .ik-app-account__block {
  background: rgba(255, 255, 255, .06);
}

/* The badged rows in the button's name, out of sight. */
.ik-app-account__flags {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.ik-app-account--collapsed .ik-app-account__block :is(.ik-app-account__text, .ik-app-account__chevron) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* The menu: `ActionMenu`'s panel, its glyphs 18px as the nav's. */
.ik-app-account__menu {
  --ik-app-account-row: 34px;
  --ik-app-account-rows: 7.5;
  min-width: 240px;
}

/* A column, so that when the window is short the workspace list gives way
   and the rows under it stay in the panel. Only `display` waits for the
   open state (an author `display` would show the closed popover); the
   column holds while it is closed too, since the fade out keeps the flex
   box to its end and would lay the name and the rows out side by side. */
.ik-app-account__menu {
  flex-direction: column;
}

.ik-app-account__menu:popover-open {
  display: flex;
}

.ik-app-account__menu > *,
.ik-app-account__menu .ik-action-menu__list > * {
  flex: none;
}

.ik-app-account__menu .ik-action-menu__list {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  min-height: 0;
}

/* A long workspace list scrolls on its own: 7½ rows, the half row saying
   there is more; down to 2½ in a short window. */
.ik-app-account__menu .ik-action-menu__list > .ik-action-menu__region {
  display: grid;
  flex: 0 1 auto;
  grid-template-columns: minmax(0, 1fr);
  min-height: calc(2.5 * var(--ik-app-account-row));
  max-height: calc(var(--ik-app-account-rows) * var(--ik-app-account-row));
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.ik-app-account__menu .ik-action-menu__icon {
  width: 18px;
  height: 18px;
}

/* Beside the collapsed sidebar it comes in from 4px left. */
.ik-app-account__menu[data-placement="right"]:not(:popover-open) {
  transform: translateX(-4px);
}

@starting-style {
  .ik-app-account__menu[data-placement="right"]:popover-open {
    transform: translateX(-4px);
  }
}

/* The user over the menu's rows. */
.ik-app-account__who {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 6px;
}

@media (prefers-reduced-motion: reduce) {
  .ik-app-account__block {
    transition: none;
  }
}
</style>
