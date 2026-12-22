<template>
  <dialog
    ref="dialog"
    class="ik-settings-dialog"
    :class="{
      'ik-settings-dialog--sheet': phone,
      'ik-settings-dialog--open': entered,
      'ik-settings-dialog--dragging': phone && swipe.dragging.value,
    }"
    :aria-labelledby="titleId"
    @cancel="onCancel"
    @close="onClose"
    @pointerdown="onPointerdown"
    @click="onClick"
  >
    <div
      ref="panel"
      class="ik-settings-dialog__panel"
      tabindex="-1"
      :style="swipe.offset.value > 0 ? { '--ik-sheet-drag': `${swipe.offset.value}px` } : undefined"
      @touchstart.passive="edge.onTouchstart"
      @touchmove="edge.onTouchmove"
      @touchend="edge.onTouchend"
      @touchcancel="edge.onTouchcancel"
    >
      <template v-if="rendered && !phone">
        <aside class="ik-settings-dialog__aside">
          <h2 :id="titleId" class="ik-settings-dialog__title">{{ title }}</h2>
          <SearchInput
            v-if="searchable"
            v-model="query"
            class="ik-settings-dialog__search"
            :placeholder="searchPlaceholder"
            :aria-label="searchPlaceholder"
            @keydown.enter.prevent="openFirstMatch"
          />
          <nav class="ik-settings-dialog__nav" :aria-label="title">
            <!-- In groups (a heading over each, the Workspace one with its switcher), or one flat list. -->
            <div v-for="group in navGroups" :key="group.key" class="ik-settings-dialog__group">
              <h3 v-if="group.label" :id="`${titleId}-${group.key}`" class="ik-settings-dialog__group-label">{{ group.label }}</h3>
              <ActionMenu
                v-if="group.key === 'workspace' && workspaces.length"
                class="ik-settings-dialog__switcher"
                :options="workspaceOptions"
                align="start"
                :label="activeWorkspaceName"
                variant="ghost"
                size="small"
                :aria-label="switchWorkspaceLabel"
              >
                <template #icon><WorkspaceAvatar :name="activeWorkspaceName" :url="workspaceInUse?.avatar" :size="18" tone="brand" /></template>
              </ActionMenu>
              <ul class="ik-settings-dialog__list" :aria-labelledby="group.label ? `${titleId}-${group.key}` : undefined">
                <li v-for="item in group.sections" :key="item.key">
                  <a
                    class="ik-settings-dialog__row"
                    :class="{ 'ik-settings-dialog__row--current': item.key === current?.key }"
                    :href="hrefOf(item.key)"
                    :data-section="item.key"
                    :aria-current="item.key === current?.key ? 'page' : undefined"
                    @click="follow($event, item.key)"
                  >
                    <span v-if="grouped || iconOf(item)" class="ik-settings-dialog__icon" aria-hidden="true"><component :is="iconOf(item)" v-if="iconOf(item)" /></span>
                    <span class="ik-settings-dialog__label">{{ item.label }}</span>
                  </a>
                  <ul v-if="anchorsOf(item.key).length" class="ik-settings-dialog__anchors">
                    <li v-for="one in anchorsOf(item.key)" :key="one.key">
                      <a class="ik-settings-dialog__row ik-settings-dialog__row--anchor" :href="anchorHref(item.key, one.key)" :data-section="item.key" :data-anchor="one.key" @click="followAnchor($event, item.key, one.key)">
                        <span class="ik-settings-dialog__label">{{ one.label }}</span>
                      </a>
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
            <p v-if="!matches.length" class="ik-settings-dialog__empty" role="status">{{ noMatchesLabel }}</p>
          </nav>
        </aside>
        <section class="ik-settings-dialog__pane" :aria-labelledby="headingId">
          <SettingsPageHead class="ik-settings-dialog__head">
            <template #heading>
              <h3 :id="headingId" ref="heading" class="ik-settings-page-head__title ik-settings-dialog__heading" tabindex="-1">
                <template v-if="shown.sub && subLabel">
                  <a class="ik-settings-dialog__crumb" :href="hrefOf(current?.key)" @click="follow($event, current?.key)">{{ current?.label }}</a>
                  <svg class="ik-settings-dialog__crumb-sep" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
                  <span class="ik-settings-dialog__heading-text">{{ subLabel }}</span>
                </template>
                <span v-else class="ik-settings-dialog__heading-text">{{ current?.label }}</span>
                <slot name="heading" v-bind="slotProps" />
              </h3>
            </template>
            <template #actions><span v-if="$slots.actions" class="ik-settings-dialog__head-own"><slot name="actions" v-bind="slotProps" /></span><span :id="`${headingId}-actions`" class="ik-settings-dialog__head-slot" /></template>
            <template #trailing>
              <button type="button" class="ik-settings-dialog__close" :aria-label="closeLabel" @click="close">
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
              </button>
            </template>
            <template #description><span v-if="$slots.description" class="ik-settings-dialog__head-own"><slot name="description" v-bind="slotProps" /></span><span :id="`${headingId}-description`" class="ik-settings-dialog__head-slot" /></template>
          </SettingsPageHead>
          <div ref="body" class="ik-settings-dialog__body">
            <WorkspaceScoped v-if="current" :hold="!show"><slot v-bind="slotProps" /></WorkspaceScoped>
          </div>
        </section>
      </template>

      <template v-else-if="rendered">
        <header
          class="ik-settings-dialog__bar"
          @pointerdown="swipe.handlers.onPointerdown"
          @pointermove="swipe.handlers.onPointermove"
          @pointerup="swipe.handlers.onPointerup"
          @pointercancel="swipe.handlers.onPointercancel"
          @touchstart.passive="swipe.handlers.onTouchstart"
          @touchmove="swipe.handlers.onTouchmove"
          @touchend="swipe.handlers.onTouchend"
          @touchcancel="swipe.handlers.onTouchcancel"
        >
          <span class="ik-settings-dialog__handle" aria-hidden="true" />
          <a
            v-if="current"
            class="ik-settings-dialog__back"
            :href="backHref"
            @click="goBack"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            <span class="ik-settings-dialog__back-label">{{ backLabel }}</span>
          </a>
          <h2 :id="titleId" ref="heading" class="ik-settings-dialog__bar-title" tabindex="-1">{{ screenTitle }}</h2>
          <button type="button" class="ik-settings-dialog__close" :aria-label="closeLabel" @click="close">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </button>
        </header>
        <div ref="body" class="ik-settings-dialog__body">
          <template v-if="!current">
            <SearchInput
              v-if="searchable"
              v-model="query"
              class="ik-settings-dialog__search"
              :placeholder="searchPlaceholder"
              :aria-label="searchPlaceholder"
              @keydown.enter.prevent="openFirstMatch"
            />
            <nav class="ik-settings-dialog__index" :aria-label="title">
              <div v-for="group in navGroups" :key="group.key" class="ik-settings-dialog__group">
                <h3 v-if="group.label" :id="`${titleId}-${group.key}`" class="ik-settings-dialog__group-label">{{ group.label }}</h3>
                <ActionMenu
                  v-if="group.key === 'workspace' && workspaces.length"
                  class="ik-settings-dialog__switcher"
                  :options="workspaceOptions"
                  align="start"
                  :label="activeWorkspaceName"
                  variant="ghost"
                  size="small"
                  :aria-label="switchWorkspaceLabel"
                >
                  <template #icon><WorkspaceAvatar :name="activeWorkspaceName" :url="workspaceInUse?.avatar" :size="18" tone="brand" /></template>
                </ActionMenu>
                <ul class="ik-settings-dialog__list" :aria-labelledby="group.label ? `${titleId}-${group.key}` : undefined">
                  <li v-for="item in group.sections" :key="item.key">
                    <a class="ik-settings-dialog__row ik-settings-dialog__row--index" :href="hrefOf(item.key)" :data-section="item.key" @click="follow($event, item.key)">
                      <span v-if="grouped || iconOf(item)" class="ik-settings-dialog__icon" aria-hidden="true"><component :is="iconOf(item)" v-if="iconOf(item)" /></span>
                      <span class="ik-settings-dialog__label">{{ item.label }}</span>
                      <svg class="ik-settings-dialog__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
                    </a>
                    <ul v-if="anchorsOf(item.key).length" class="ik-settings-dialog__anchors">
                      <li v-for="one in anchorsOf(item.key)" :key="one.key">
                        <a class="ik-settings-dialog__row ik-settings-dialog__row--index ik-settings-dialog__row--anchor" :href="anchorHref(item.key, one.key)" :data-section="item.key" :data-anchor="one.key" @click="followAnchor($event, item.key, one.key)">
                          <span class="ik-settings-dialog__label">{{ one.label }}</span>
                        </a>
                      </li>
                    </ul>
                  </li>
                </ul>
              </div>
              <p v-if="!matches.length" class="ik-settings-dialog__empty" role="status">{{ noMatchesLabel }}</p>
            </nav>
          </template>
          <template v-else>
            <!-- A phone's bar has no room beside its title: the screen's description and action open its body. -->
            <div class="ik-settings-dialog__lead">
              <p class="ik-settings-page-head__description"><span v-if="$slots.description" class="ik-settings-dialog__head-own"><slot name="description" v-bind="slotProps" /></span><span :id="`${headingId}-phone-description`" class="ik-settings-dialog__head-slot" /></p>
              <div class="ik-settings-page-head__actions"><span v-if="$slots.actions" class="ik-settings-dialog__head-own"><slot name="actions" v-bind="slotProps" /></span><span :id="`${headingId}-phone-actions`" class="ik-settings-dialog__head-slot" /></div>
            </div>
            <WorkspaceScoped :hold="!show"><slot v-bind="slotProps" /></WorkspaceScoped>
          </template>
        </div>
      </template>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// The application's settings as a routed dialog (`/settings/<section>/<sub>`)
// over the page the user is on: a modal route (`modalRoute`,
// `installModalRoutes`), shown while the route is under `basePath`. The
// page stays under it; closing (the ×, Escape, a click outside, a swipe
// down) goes back to it, through the history when the dialog was opened
// over it, else (a deep link, a reload in a new tab) to the route's
// fallback page. Every screen is a URL: a reload, a link opened in a new
// tab and the browser's back all work.
//
// A desktop: a 900×680 card (less on a small screen), the modal's surface,
// border, radius and shadow. On its left a 232px column on the first
// surface: the title, an optional search that filters the sections by
// label and `keywords` (Enter opens the first), and the sections as 40px
// rows like the sidebar's (an 18px glyph, the current one in the brand
// colour on its tint; links, so they open in a new tab too). On the right
// the section: its heading (or "Section › `subLabel`" for a screen under
// it, the section a link back), the ×, and the body that scrolls: the
// default slot, given `{ section, sub, open, close }`. With no section in
// the URL the first one is shown.
//
// A phone: a sheet over the whole height, its bar the drag handle: on
// `/settings` the sections as rows with a chevron (the index); on a
// section its screen with "‹ Settings" back to the index, on a screen under
// it "‹ Section"; the bar's title is the screen's. Back is the browser's
// back when the previous entry is that screen, otherwise a replace, so one
// back affordance and the browser's back agree: a section opened from the
// index is an entry of its own, the browser's back (Safari's edge swipe)
// shows the index again with the sheet still open, and a second closes it.
// Android's back (Chrome's button and gesture) is no history back while
// the sheet is open: it is a close request to the dialog, as Escape is, and
// on a section it is the back button too (on the index, and on a desktop,
// the close). An iOS home screen app has no edge swipe of its own: there a
// swipe right from the left edge of a screen is the back button
// (`useEdgeSwipeBack`).
//
// Focus stays inside (a native `<dialog>` on the top layer, the page
// inert); it starts on the current section's row (the search with
// `searchable`) on a desktop and on the screen's title on a phone, and
// moves to the new screen's title when a phone screen changes. The
// browser puts it back where it was on close.
import { computed, h, markRaw, nextTick, onBeforeUnmount, provide, ref, useId, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDialog, firstControl } from '../composables/useDialog'
import { useEdgeSwipeBack } from '../composables/useEdgeSwipeBack'
import { useKeyboardInset } from '../composables/useKeyboardInset'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useSwipeToClose } from '../composables/useSwipeToClose'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { leavePageHeader } from './pageHeader'
import { isModalRoute, useModalRoute } from '../shell/modalRoute'
import { resolveNavIcon } from '../shell/navIcons'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import WorkspaceAvatar from '../avatars/WorkspaceAvatar.vue'
import SearchInput from './SearchInput.vue'
import SettingsPageHead from './SettingsPageHead.vue'
import { WorkspaceScoped } from '../shell/workspaceScope'
import {
  IK_SETTINGS_PAGE_HEAD,
  filterSettingsAnchors,
  filterSettingsSections,
  groupSettingsSections,
  settingsLink,
  settingsLocation,
  settingsPath,
  type SettingsDialogGroup,
  type SettingsDialogSection,
  type SettingsWorkspace,
  type SettingsLocation,
  type SettingsSlotProps,
} from './settingsDialog'

// Opened from a page header's ⋮ or button, still not the header's row.
leavePageHeader()

const props = withDefaults(defineProps<{
  sections: readonly SettingsDialogSection[]
  /** The dialog's title, the nav's name and the phone's index title. */
  title?: string
  /** The route the dialog is shown on, and its sections under it. */
  basePath?: string
  /** The name of the screen under the section (the workspace's name): the heading then reads "Section › name". */
  subLabel?: string
  /** A search over the sections at the top of the nav. */
  searchable?: boolean
  searchPlaceholder?: string
  noMatchesLabel?: string
  closeLabel?: string
  /** The application's own groups (a section's `group`), in order, and new labels for the kit's. */
  groups?: readonly SettingsDialogGroup[]
  /** The account's workspaces: the Workspace group's heading carries a switcher over them. */
  workspaces?: readonly SettingsWorkspace[]
  /** The workspace in use (its pages are about it): checked in the switcher. */
  activeWorkspace?: string | number | null
  /** More rows under the switcher's workspaces, after a line ("New workspace" with `navIcons.add`). */
  workspaceActions?: readonly ActionMenuOption[]
  switchWorkspaceLabel?: string
}>(), {
  title: 'Settings',
  basePath: '/settings',
  subLabel: '',
  searchable: false,
  searchPlaceholder: 'Search settings',
  noMatchesLabel: 'No settings match.',
  closeLabel: 'Close settings',
  groups: () => [],
  workspaces: () => [],
  activeWorkspace: null,
  workspaceActions: () => [],
  switchWorkspaceLabel: 'Switch workspace',
})

const emit = defineEmits<{
  /** A workspace picked in the switcher. */
  selectWorkspace: [id: string | number]
}>()

defineSlots<{
  /** The section's screen: `section` its key, `sub` the rest of the path (or null), `open(section, sub?)` to go to another screen, `close()`. */
  default?(props: SettingsSlotProps): unknown
  /** After the heading's words, inside it: a chip ("current"). */
  heading?(props: SettingsSlotProps): unknown
  /** What the screen adds ("+ Create token"), at the end of the header's title line; a standard Button leaves the header its height. */
  actions?(props: SettingsSlotProps): unknown
  /** A line under the screen's title. */
  description?(props: SettingsSlotProps): unknown
}>()

// A page's action and description go to the header (`SettingsHeadParts`), on a phone to the body's lead.
provide(IK_SETTINGS_PAGE_HEAD, {
  get actions() { return `#${CSS.escape(`${headingId}${phone.value ? '-phone' : ''}-actions`)}` },
  get description() { return `#${CSS.escape(`${headingId}${phone.value ? '-phone' : ''}-description`)}` },
})

const route = useRoute()
const router = useRouter()
const modal = useModalRoute()

const titleId = useId()
const headingId = useId()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const panel = useTemplateRef<HTMLElement>('panel')
const body = useTemplateRef<HTMLElement>('body')
const heading = useTemplateRef<HTMLElement>('heading')

const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)

// Shown while the route is a modal route under `basePath`.
const location = computed<SettingsLocation | null>(() => {
  if (!isModalRoute(route)) return null
  const base = settingsPath(props.basePath)
  if (route.path !== base && !route.path.startsWith(`${base}/`)) return null
  return settingsLocation(route.path, props.basePath)
})
const show = computed(() => location.value !== null)

// The screen on show, kept through the leave transition: the dialog goes
// out as it was, not as the page under it (nor in the workspace switched to:
// `WorkspaceScoped` holds it, it mounts again in the new one as it opens).
const shown = ref<SettingsLocation>({ section: null, sub: null })
watch(location, (next) => { if (next) shown.value = next }, { immediate: true })

const query = ref('')
const matches = computed(() => filterSettingsSections(props.sections, query.value))
// The settings the search finds by name, under their sections (each a link to the field).
const anchorMatches = computed(() => filterSettingsAnchors(props.sections, query.value))
const anchorsOf = (key: string) => anchorMatches.value.filter(one => one.section.key === key).map(one => one.anchor)
const anchorHref = (section: string, anchor: string) => router.resolve(settingsLink(section, anchor, props.basePath)).href
const grouped = computed(() => props.sections.some(section => section.group))
// In groups every row has its 18px icon place (an icon, or empty), so the labels line up.
// The nav's groups as drawn (the search's matches in them); one unnamed group when flat.
const navGroups = computed(() => groupSettingsSections(matches.value, props.groups) ?? [{ key: '', label: '', sections: matches.value }])
const byKey = (key: string | null | undefined) => props.sections.find(item => item.key === key)

// The Workspace group's switcher: each workspace with its avatar, the one in use checked, then the application's rows.
const avatarOf = (one: SettingsWorkspace) => markRaw({ render: () => h(WorkspaceAvatar, { name: one.name, url: one.avatar ?? null, size: 18, tone: 'brand' }) })
const workspaceInUse = computed(() => props.workspaces.find(one => one.id === props.activeWorkspace) ?? props.workspaces[0])
const activeWorkspaceName = computed(() => workspaceInUse.value?.name ?? '')
const workspaceOptions = computed<ActionMenuOption[]>(() => [
  ...props.workspaces.map(one => ({
    key: `workspace-${one.id}`,
    label: one.name,
    icon: avatarOf(one),
    checked: one.id === props.activeWorkspace,
    onSelect: () => { if (one.id !== props.activeWorkspace) emit('selectWorkspace', one.id) },
  })),
  ...(props.workspaceActions.length ? [{ type: 'divider' as const, key: 'workspace-actions' }, ...props.workspaceActions] : []),
])

// A desktop with no section (or an unknown one) shows the first; a phone its index.
const current = computed(() => byKey(shown.value.section) ?? (phone.value ? undefined : props.sections[0]))
const screenTitle = computed(() => {
  if (!current.value) return props.title
  return shown.value.sub && props.subLabel ? props.subLabel : current.value.label
})
const backLabel = computed(() => (shown.value.sub ? current.value?.label ?? props.title : props.title))
const backPath = computed(() => (shown.value.sub ? settingsPath(props.basePath, current.value?.key) : settingsPath(props.basePath)))
const backHref = computed(() => router.resolve(backPath.value).href)

const iconOf = (item: SettingsDialogSection) => (item.icon === null ? null : item.icon ?? resolveNavIcon(item.label, item.key))
const hrefOf = (key: string | undefined) => router.resolve(settingsPath(props.basePath, key)).href

function open(section: string, sub: string | null = null) {
  const target = settingsPath(props.basePath, section, sub)
  if (target === route.path) return
  void modal.push(target)
}

function close() {
  void modal.close()
}

const slotProps = computed<SettingsSlotProps>(() => ({
  section: current.value?.key ?? '',
  sub: shown.value.sub,
  open,
  close,
}))

// A link's own click: a modified one (a new tab) is the browser's.
function follow(event: MouseEvent, key: string | undefined) {
  if (!key || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  open(key)
}

function followAnchor(event: MouseEvent, section: string, anchor: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  openAnchor(section, anchor)
}

// A setting of a section: the page, scrolled to it, marked and focused.
function openAnchor(section: string, anchor: string) {
  const target = settingsLink(section, anchor, props.basePath)
  if (target === route.fullPath) void reveal(anchor)
  else void modal.push(target)
}

// Enter in the search: the first section it finds, or the setting it finds
// first when that is all it matches in its section.
function openFirstMatch() {
  const first = matches.value[0]
  if (!first) return
  const own = anchorsOf(first.key)
  const byName = [first.label, ...(first.keywords ?? [])].join(' ').toLocaleLowerCase()
  const words = query.value.toLocaleLowerCase().split(/\s+/).filter(Boolean)
  if (own.length && !words.every(word => byName.includes(word))) openAnchor(first.key, own[0].key)
  else open(first.key)
}

// The field a settings link names (`#default-search`, `settingsLink`): once
// its page has drawn it (a page that loads first draws it later, so it is
// waited for, a few seconds at most), scrolled to the middle of the pane,
// marked for a moment (`ik-settings-anchor--flash`) and its control focused
// (the field itself when it has none). A new link while waiting wins.
const anchor = computed(() => {
  if (!show.value) return ''
  const raw = route.hash.replace(/^#/, '')
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
})
const FLASH_MS = 1600
const WAIT_MS = 4000
let revealing = 0
async function reveal(key: string) {
  const ticket = ++revealing
  const started = performance.now()
  const selector = `[data-settings-anchor="${CSS.escape(key)}"]`
  let field: HTMLElement | null = null
  while (ticket === revealing && performance.now() - started < WAIT_MS) {
    field = panel.value?.querySelector<HTMLElement>(selector) ?? null
    if (field) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  if (!field || ticket !== revealing) return
  field.scrollIntoView({ block: 'center' })
  field.classList.remove('ik-settings-anchor--flash')
  void field.offsetWidth
  field.classList.add('ik-settings-anchor--flash')
  const marked = field
  setTimeout(() => marked.classList.remove('ik-settings-anchor--flash'), FLASH_MS)
  const control = marked.querySelector<HTMLElement>('input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled), [contenteditable="true"], [tabindex]:not([tabindex="-1"])')
  if (control) control.focus({ preventScroll: true })
  else {
    if (!marked.hasAttribute('tabindex')) marked.tabIndex = -1
    marked.focus({ preventScroll: true })
  }
}
watch([anchor, () => current.value?.key], ([key]) => {
  if (key && rendered.value) void nextTick(() => reveal(key))
})

function goBack(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  void modal.back(backPath.value)
}

// An iOS home screen app's edge swipe on a phone's screen: its back button.
const edge = useEdgeSwipeBack(() => phone.value && show.value && Boolean(current.value), () => void modal.back(backPath.value))

// The dialog's content is there while it is shown and through its leave.
const rendered = ref(false)

function placeFocus() {
  if (phone.value) {
    ;(heading.value ?? panel.value)?.focus({ preventScroll: true })
    return
  }
  const root = panel.value
  const target = root?.querySelector<HTMLElement>(props.searchable
    ? '.ik-settings-dialog__search input'
    : '.ik-settings-dialog__row--current')
  ;(target ?? (root ? firstControl(root) : null) ?? root)?.focus({ preventScroll: true })
}

// A close request with no Escape pressed (Android's back): on a phone's
// section the back button, else the close.
function backOrClose() {
  if (phone.value && current.value) void modal.back(backPath.value)
  else close()
}

// What the close request the browser does not let be prevented asked for
// (Chromium's, with no gesture since the last prevented one): the dialog's
// own `close` follows, and goes there, once.
let requested: (() => void) | null = null

const { open: entered, onClose, onPointerdown, onClick } = useDialog({
  dialog,
  panel,
  show: () => show.value,
  dismiss: close,
  // A route of its own: Back is the router's.
  back: false,
  closedByBrowser() {
    const action = requested ?? backOrClose
    requested = null
    action()
  },
  shown() {
    rendered.value = true
    void nextTick(() => {
      placeFocus()
      if (anchor.value) void reveal(anchor.value)
    })
  },
  closed() {
    rendered.value = false
    query.value = ''
  },
})
defineExpose({ close, open })

// Escape's close request, told from Android's back, which presses no key.
// Heard on the document: with focus on the body (the control that had it
// gone or disabled) Escape still asks the dialog to close.
let escape = false
function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  escape = true
  setTimeout(() => { escape = false })
}
watch(show, (visible) => {
  if (visible) document.addEventListener('keydown', onKeydown, true)
  else document.removeEventListener('keydown', onKeydown, true)
}, { immediate: true })
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown, true))

// A close request: the dialog's own `cancel` only (a file input's dismissed
// picker bubbles one too). Escape closes; Android's back goes back first.
function onCancel(event: Event) {
  if (event.target !== dialog.value) return
  const action = escape ? close : backOrClose
  escape = false
  if (!event.cancelable) {
    requested = action
    return
  }
  event.preventDefault()
  requested = null
  action()
}

// A new screen starts at its top; on a phone focus goes to its title.
watch(() => [shown.value.section, shown.value.sub], () => {
  if (!show.value || !rendered.value) return
  void nextTick(() => {
    body.value?.scrollTo?.({ top: 0 })
    if (phone.value) heading.value?.focus({ preventScroll: true })
  })
})

// Swiping the sheet down by its bar closes it.
const swipe = useSwipeToClose(() => phone.value && show.value, () => close())
watch(show, (visible) => { if (visible) swipe.reset() })

// The sheet stays above the on-screen keyboard.
useKeyboardInset(panel, computed(() => show.value && phone.value))
</script>

<style>
.ik-settings-dialog {
  --ik-settings-dialog-width: 900px;
  --ik-settings-dialog-height: 680px;
  --ik-settings-dialog-nav-width: 232px;
  --ik-settings-dialog-inset: 22px;
  --ik-card-inset: var(--ik-settings-dialog-inset);
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-strong);
  overflow: visible;
}

.ik-settings-dialog[open] {
  display: grid;
  place-items: center;
}

/* The modal's scrim. */
.ik-settings-dialog::backdrop {
  background: rgba(0, 0, 0, .55);
  opacity: 0;
  transition: opacity .22s ease;
}

.ik-settings-dialog--open::backdrop {
  opacity: 1;
}

/* The modal's card: its surface, border, radius and shadow. */
.ik-settings-dialog__panel {
  position: relative;
  display: grid;
  grid-template-columns: var(--ik-settings-dialog-nav-width) minmax(0, 1fr);
  width: min(var(--ik-settings-dialog-width), calc(100vw - 28px));
  height: min(var(--ik-settings-dialog-height), calc(100dvh - 28px));
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-surface-raised);
  box-shadow: 0 30px 80px rgba(0, 0, 0, .55), 0 8px 24px rgba(0, 0, 0, .4);
  outline: none;
  opacity: 0;
  transform: scale(.5);
  transition: opacity .22s ease, transform .22s cubic-bezier(.32, .72, 0, 1);
}

.ik-settings-dialog--open > .ik-settings-dialog__panel {
  opacity: 1;
  transform: none;
}

/* The nav: a column on the first surface, a line at its right edge. */
.ik-settings-dialog__aside {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 18px 10px 12px;
  border-right: 1px solid var(--color-divider);
  background: var(--color-surface-1);
}

.ik-settings-dialog__title {
  margin: 0 0 14px;
  padding: 0 12px;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
}

.ik-settings-dialog__search {
  flex: none;
  margin: 0 0 6px;
}

.ik-settings-dialog__nav {
  min-height: 0;
  overflow-y: auto;
}

/* With a mouse, the menu's scrollbar shows only while the pointer is in the
   menu, or a keyboard focus is (:focus-visible): a click on a section leaves
   the focus there, and the bar still goes when the pointer leaves. Only
   its colour changes: a hidden scrollbar keeps its width, so the rows do
   not move when it appears, and a menu that fits keeps the whole width
   (its rows' edges are the search's). A touch screen keeps its own
   overlay scrollbar. */
@media (hover: hover) and (pointer: fine) {
  .ik-settings-dialog__nav {
    scrollbar-color: transparent transparent;
  }

  .ik-settings-dialog__nav::-webkit-scrollbar-thumb {
    background: transparent !important;
  }

  .ik-settings-dialog__nav:hover,
  .ik-settings-dialog__nav:has(:focus-visible) {
    scrollbar-color: #333 transparent;
  }

  .ik-settings-dialog__nav:hover::-webkit-scrollbar-thumb,
  .ik-settings-dialog__nav:has(:focus-visible)::-webkit-scrollbar-thumb {
    background: #333 !important;
  }

  /* Under the pointer it lightens, as base.css's does everywhere else. */
  .ik-settings-dialog__nav::-webkit-scrollbar-thumb:hover {
    background: #555 !important;
  }
}

.ik-settings-dialog__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* A setting the search found, under its section: a shorter row, indented
   past the section's icon, its words quieter. */
.ik-settings-dialog__anchors {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ik-settings-dialog__row.ik-settings-dialog__row--anchor {
  height: 32px;
  margin-top: 0;
  padding-left: 42px;
  font-size: 13px;
  font-weight: 400;
}

/* A section's row: the sidebar's (AppNav): 40px, the pill behind it. */
.ik-settings-dialog__row {
  position: relative;
  isolation: isolate;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  height: 40px;
  margin-top: 4px;
  padding: 0 12px;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 500;
  line-height: 24.5px;
  text-decoration: none;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-settings-dialog__row::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: 10px;
  background: transparent;
  transition: background-color .15s ease;
}

@media (hover: hover) and (pointer: fine) {
  .ik-settings-dialog__row:hover::before {
    background: rgba(255, 255, 255, .06);
  }
}

.ik-settings-dialog__row--current {
  color: var(--color-brand, var(--color-text-strong));
  font-weight: 600;
}

.ik-settings-dialog__row--current::before,
.ik-settings-dialog__row--current:hover::before {
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 15%, transparent);
}

.ik-settings-dialog__row:focus-visible::before {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-settings-dialog__icon {
  display: inline-flex;
  flex: none;
  width: 18px;
  height: 18px;
  margin-right: 12px;
  color: var(--color-text-strong);
}

.ik-settings-dialog__row--current .ik-settings-dialog__icon {
  color: inherit;
}

.ik-settings-dialog__icon > svg {
  width: 18px;
  height: 18px;
}

.ik-settings-dialog__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* The nav in groups: a heading in small capitals over each (as a menu's group), 14px between groups. */
.ik-settings-dialog__group + .ik-settings-dialog__group {
  margin-top: 14px;
}

.ik-settings-dialog__group-label {
  margin: 0;
  padding: 6px 12px 2px;
  color: var(--color-text-dim);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .06em;
  line-height: 16px;
  text-transform: uppercase;
}

/* The Workspace group's switcher: the workspace in use, its avatar, a chevron; its menu's glyphs 18px. */
.ik-settings-dialog__switcher {
  display: flex;
  margin: 4px 0 2px;
}

.ik-settings-dialog__switcher .ik-action-menu__trigger {
  flex: 1 1 auto;
  justify-content: flex-start;
  /* The avatar in the rows' icon column: 12px in, 18px wide, 12px to the name. */
  gap: 12px;
  min-width: 0;
  height: 36px;
  padding: 0 10px 0 12px;
  border-radius: 10px;
  color: var(--color-text-strong);
  font-size: 13.5px;
  font-weight: 600;
}

.ik-settings-dialog__switcher .ik-button__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-settings-dialog__switcher .ik-action-menu__trigger::after {
  content: '';
  flex: none;
  width: 7px;
  height: 7px;
  margin: -3px 2px 0 0;
  border: solid var(--color-text-muted);
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}

.ik-settings-dialog__switcher .ik-action-menu__icon {
  width: 18px;
  height: 18px;
}

/* Its menu hangs from the switcher's left end, as wide as the switcher at
   the least and 360px at the most, never wider than the screen; a long
   name in it is cut (ActionMenu), not scrolled sideways. */
.ik-settings-dialog__switcher .ik-action-menu__menu {
  min-width: max(160px, var(--ik-action-menu-trigger-width, 0px));
  max-width: min(360px, calc(100vw - 32px));
  overflow-x: hidden;
}

.ik-settings-dialog__empty {
  margin: 10px 12px;
  color: var(--color-text-muted);
  font-size: 13px;
}

/* The section: its heading and the ×, the body that scrolls. */
.ik-settings-dialog__pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* The screen's header (`SettingsPageHead`): its title line one standard Button tall, the × on it, then the description. */
.ik-settings-dialog__head {
  flex: none;
  padding: 14px var(--ik-settings-dialog-inset) 8px;
}

.ik-settings-dialog__head .ik-settings-dialog__close {
  margin: 0 -7px 0 0;
}

/* The page's places in the header: a span each, nothing shown while empty. */
.ik-settings-dialog__head-slot,
.ik-settings-dialog__head-own {
  display: contents;
}

:is(.ik-settings-dialog__head, .ik-settings-dialog__lead) :is(.ik-settings-page-head__actions, .ik-settings-page-head__description):not(:has(.ik-settings-dialog__head-own, .ik-settings-dialog__head-slot:not(:empty))),
.ik-settings-dialog__lead:not(:has(.ik-settings-dialog__head-own, .ik-settings-dialog__head-slot:not(:empty))) {
  display: none;
}

/* A phone: the screen's description, its action at the end, before the screen. */
.ik-settings-dialog__lead {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 12px;
}

.ik-settings-dialog__lead .ik-settings-page-head__description {
  flex: 1 1 200px;
}

.ik-settings-dialog__heading {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  margin: 0;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  outline: none;
}

.ik-settings-dialog__heading-text {
  min-width: 0;
  overflow-wrap: anywhere;
}

.ik-settings-dialog__crumb {
  color: var(--color-text-muted);
  font-weight: 600;
  text-decoration: none;
  border-radius: 4px;
}

.ik-settings-dialog__crumb:hover {
  color: var(--color-text-strong);
}

.ik-settings-dialog__crumb:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: 2px;
}

.ik-settings-dialog__crumb-sep {
  flex: none;
  width: 14px;
  height: 14px;
  color: var(--color-text-dim);
}

/* The ×: the modal's, a bare 18px glyph in a 32px round button. */
.ik-settings-dialog__close {
  position: relative;
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin: -4px -7px 0 auto;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: background-color .15s, color .15s;
}

.ik-settings-dialog__close svg {
  width: 18px;
  height: 18px;
}

.ik-settings-dialog__close::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 40px;
  height: 40px;
  transform: translate(-50%, -50%);
}

@media (hover: hover) and (pointer: fine) {
  .ik-settings-dialog__close:hover {
    background: color-mix(in srgb, var(--color-text-strong) 9%, transparent);
    color: var(--color-text-strong);
  }
}

.ik-settings-dialog__close:focus-visible {
  outline: none;
  background: color-mix(in srgb, var(--color-text-strong) 9%, transparent);
  color: var(--color-text-strong);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
}

/* One column no wider than the pane: a long unbroken name in it is cut or
   wrapped, not a column wider than the screen (an auto column takes its
   longest word). */
.ik-settings-dialog__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  flex: 1 1 auto;
  align-content: start;
  gap: 22px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* The scrollbar's room is kept while a screen fits, so a list that grows past the height does not narrow. */
  scrollbar-gutter: stable;
  padding: 10px var(--ik-settings-dialog-inset) 24px;
}

/* A phone: a sheet over the whole height, from the bottom edge. */
.ik-settings-dialog--sheet {
  --ik-settings-dialog-inset: 16px;
}

.ik-settings-dialog--sheet[open] {
  align-items: end;
}

.ik-settings-dialog--sheet::backdrop {
  background: rgba(0, 0, 0, .62);
  -webkit-backdrop-filter: blur(3px);
  backdrop-filter: blur(3px);
}

.ik-settings-dialog--sheet > .ik-settings-dialog__panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: calc(var(--ik-visual-viewport-height, 100dvh) - max(8px, env(safe-area-inset-top, 0px)));
  margin-bottom: var(--ik-keyboard-inset, 0px);
  border-width: 1px 0 0;
  border-radius: 18px 18px 0 0;
  box-shadow: 0 -12px 40px rgba(0, 0, 0, .45);
  opacity: 1;
  transform: translateY(100%);
  transition: transform .28s cubic-bezier(.32, .72, 0, 1);
}

.ik-settings-dialog--sheet.ik-settings-dialog--open > .ik-settings-dialog__panel {
  transform: translateY(var(--ik-sheet-drag, 0px));
}

.ik-settings-dialog--sheet.ik-settings-dialog--dragging > .ik-settings-dialog__panel {
  transition: none;
}

/* The bar: the drag handle, back on the left, the title in the middle, the
   × on the right. One height on the index and on a screen: the back slot is
   as wide when it is empty, and "‹ Settings" fills its row rather than
   growing it, so the title, the × and the line under them stay put. */
.ik-settings-dialog__bar {
  position: relative;
  box-sizing: border-box;
  display: grid;
  flex: none;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  height: 56px;
  padding: 14px 12px 6px;
  /* The border colour: the divider is all but the raised sheet's own. */
  border-bottom: 1px solid var(--color-border);
  touch-action: none;
  user-select: none;
}

.ik-settings-dialog__handle {
  position: absolute;
  top: 7px;
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}

.ik-settings-dialog__back {
  grid-column: 1;
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 2px;
  max-width: 100%;
  align-self: stretch;
  padding: 0 6px 0 2px;
  border-radius: 8px;
  color: var(--color-brand, var(--color-text-strong));
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-settings-dialog__back:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
}

.ik-settings-dialog__back svg {
  flex: none;
  width: 18px;
  height: 18px;
}

.ik-settings-dialog__back-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-settings-dialog__bar-title {
  grid-column: 2;
  max-width: 52vw;
  margin: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
  outline: none;
}

.ik-settings-dialog__bar > .ik-settings-dialog__close {
  grid-column: 3;
  justify-self: end;
  margin: 0;
}

.ik-settings-dialog--sheet .ik-settings-dialog__body {
  padding: 16px var(--ik-settings-dialog-inset) max(24px, env(safe-area-inset-bottom, 0px));
}

/* The phone's index: the sections as 48px rows with a chevron. */
.ik-settings-dialog__index .ik-settings-dialog__row {
  height: 48px;
  margin-top: 2px;
  font-size: 15px;
}

.ik-settings-dialog__index .ik-settings-dialog__row:active::before {
  background: rgba(255, 255, 255, .06);
}

.ik-settings-dialog__chevron {
  flex: none;
  width: 16px;
  height: 16px;
  margin-left: 8px;
  color: var(--color-text-muted);
}

/* The setting a settings link opened: marked for a moment, a brand wash
   and a ring that fade (`settingsLink`). The ring is drawn inside the
   setting: a row lies edge to edge in its group's frame, which clips what
   passes its border, and a ring around the row lost its sides there.
   Without motion the wash stands, then goes. */
.ik-settings-anchor--flash {
  border-radius: 10px;
  animation: ik-settings-anchor-flash 1.6s ease-out;
}

@keyframes ik-settings-anchor-flash {
  0%, 35% {
    background-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 18%, transparent);
    box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 55%, transparent);
  }
  100% {
    background-color: transparent;
    box-shadow: inset 0 0 0 2px transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ik-settings-anchor--flash {
    animation: none;
    background-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 18%, transparent);
  }

  .ik-settings-dialog::backdrop,
  .ik-settings-dialog__panel,
  .ik-settings-dialog--sheet > .ik-settings-dialog__panel {
    transition: none;
  }
}
</style>
