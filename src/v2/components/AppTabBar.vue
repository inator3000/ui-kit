<template>
  <nav
    v-show="!keyboardOpen"
    ref="bar"
    class="ik-app-tabs"
    :class="{ 'ik-app-tabs--action': !!action, 'ik-app-tabs--floating': floating }"
    :aria-label="navLabel"
  >
    <span
      v-if="floating"
      class="ik-app-tabs__indicator"
      :class="{ 'ik-app-tabs__indicator--ready': indicator.ready }"
      :style="indicator.style"
      aria-hidden="true"
    />
    <template v-for="slot in slots" :key="slot.key">
      <a
        v-if="slot.kind === 'tab'"
        class="ik-app-tabs__tab"
        :class="{ 'ik-app-tabs__tab--active': slot.item.key === current }"
        :href="hrefOf(slot.item)"
        :aria-current="slot.item.key === current ? 'page' : undefined"
        @click="onTab($event, slot.item)"
      >
        <span class="ik-app-tabs__icon">
          <component :is="slot.item.icon" v-if="slot.item.icon" />
          <span v-if="badgeOf(slot.item)" class="ik-app-tabs__badge">{{ badgeOf(slot.item) }}</span>
        </span>
        <span class="ik-app-tabs__label">{{ slot.item.label }}</span>
      </a>
      <button
        v-else-if="slot.kind === 'action'"
        type="button"
        class="ik-app-tabs__tab ik-app-tabs__action"
        :aria-label="slot.item.label"
        @click="emit('action', slot.item)"
      >
        <span class="ik-app-tabs__plus"><component :is="slot.item.icon ?? icons.add" /></span>
      </button>
      <button
        v-else
        type="button"
        class="ik-app-tabs__tab"
        :class="{ 'ik-app-tabs__tab--active': moreCurrent, 'ik-app-tabs__tab--pressed': sheetOpen && !moreCurrent }"
        aria-haspopup="dialog"
        :aria-expanded="sheetOpen"
        @click="sheetOpen = true"
      >
        <span class="ik-app-tabs__icon">
          <component :is="icons.moreTabs" />
          <span v-if="moreFlag" class="ik-app-tabs__dot" />
        </span>
        <span class="ik-app-tabs__label">{{ moreLabel }}</span>
      </button>
    </template>
  </nav>

  <dialog
    ref="sheet"
    class="ik-app-sheet"
    :class="{ 'ik-app-sheet--open': sheetIn }"
    :aria-label="more ? moreLabel : accountLabel"
    @cancel="sheetDialog.onCancel"
    @close="sheetDialog.onClose"
    @pointerdown="sheetDialog.onPointerdown"
    @click="sheetDialog.onClick"
  >
    <div
      ref="sheetPanel"
      class="ik-app-sheet__panel"
      tabindex="-1"
      autofocus
    >
      <span class="ik-app-sheet__grip" aria-hidden="true" />
      <AppMoreSheet
        :overflow="overflow"
        :workspace-nav="workspaceNav"
        :bottom-nav="bottomNav"
        :account="account"
        :workspaces="workspaces"
        :active-workspace="activeWorkspace"
        :workspaces-label="workspacesLabel"
        :current="current"
        :expanded="expanded"
        :open="sheetOpen"
        @choose="choose"
        @pick="pickWorkspace"
        @toggle="emit('toggle', $event)"
      >
        <template v-if="$slots.notice" #notice><slot name="notice" /></template>
      </AppMoreSheet>
    </div>
  </dialog>
</template>

<script setup lang="ts">
// The phone's tab bar (AppScaffold `phoneTabs`): at most five slots at the
// foot of the frame, under the page's pane, over the home indicator's safe
// area. Each tab a link, its icon over its label, 56px tall (the 44px
// target with room); the current one in the brand colour with
// `aria-current`. A badge rides the icon's corner; More carries a dot while
// an entry hidden in it has one. More opens a bottom sheet (a native modal
// `<dialog>`, as the drawer was) with AppMoreSheet: the user and the
// workspaces to switch between, `workspaceNav`, the hidden entries, and
// `bottomNav` (Settings, Sign out), which never take a slot. Without More (every entry fits) the
// same sheet, without the entries, opens from the bar's account button
// (`openSheet`). The bar steps aside while the on-screen keyboard is up: the
// visual viewport shorter than the window by a keyboard's height, or a text
// field focused on a touch screen (iOS does not resize the viewport for it).
import {
  computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, useTemplateRef, watch,
} from 'vue'
import { useRouter } from 'vue-router'
import AppMoreSheet from './AppMoreSheet.vue'
import { useDialog } from '../composables/useDialog'
import { icons } from '../icons/icons'
import type { AppAccount, AppWorkspace } from '../shell/account'
import { navBadge, type NavEntry, type NavItem } from '../shell/nav'

const props = withDefaults(defineProps<{
  tabs: readonly NavItem[]
  overflow: readonly NavEntry[]
  more: boolean
  /** A solid pill over the page, inset from the edges and the foot, instead of a docked strip. */
  floating?: boolean
  /** The centre "+", in the middle slot. */
  action?: NavItem
  current?: string
  /** The keys of the open groups (AppScaffold's); a group in More opens and closes through `toggle`. */
  expanded: readonly string[]
  account?: AppAccount
  workspaces?: readonly AppWorkspace[]
  activeWorkspace?: string | number
  workspaceNav?: readonly NavEntry[]
  bottomNav?: readonly NavEntry[]
  navLabel: string
  moreLabel: string
  accountLabel: string
  workspacesLabel: string
}>(), {
  floating: false,
  action: undefined,
  current: undefined,
  account: undefined,
  workspaces: () => [],
  activeWorkspace: undefined,
  workspaceNav: () => [],
  bottomNav: () => [],
})

const emit = defineEmits<{
  navigate: [item: NavItem]
  action: [item: NavItem]
  toggle: [item: NavItem]
  selectWorkspace: [id: string | number]
}>()

const router = useRouter() as ReturnType<typeof useRouter> | undefined

type Slot =
  | { kind: 'tab', key: string, item: NavItem }
  | { kind: 'action', key: string, item: NavItem }
  | { kind: 'more', key: string }

const slots = computed<Slot[]>(() => {
  const list: Slot[] = props.tabs.map(item => ({ kind: 'tab', key: item.key, item }))
  if (props.more) list.push({ kind: 'more', key: '__more' })
  if (props.action) list.splice(Math.floor(list.length / 2), 0, { kind: 'action', key: '__action', item: props.action })
  return list
})

function badgeOf(item: NavItem) {
  return navBadge(item)
}

function flagged(entries: readonly NavEntry[]): boolean {
  return entries.some(entry => entry.type !== 'divider'
    && (navBadge(entry) !== '' || (entry.children ? flagged(entry.children) : false)))
}

function holds(entries: readonly NavEntry[], key: string | undefined): boolean {
  return !!key && entries.some(entry => entry.type !== 'divider'
    && (entry.key === key || (entry.children ? holds(entry.children, key) : false)))
}

const moreFlag = computed(() => flagged(props.overflow) || flagged(props.bottomNav))
// A page that is a tab is current there, never in More too: a group left in
// More may be keyed by the route of its page that became a tab (steaminator's
// CS2 Farm is keyed `/farm`, its first page's route).
const moreCurrent = computed(() => !props.tabs.some(tab => tab.key === props.current)
  && (holds(props.overflow, props.current)
    || holds(props.bottomNav, props.current) || holds(props.workspaceNav, props.current)))

function hrefOf(item: NavItem) {
  try {
    return router ? router.resolve(item.key).href : item.key
  } catch {
    return item.key
  }
}

function onTab(event: MouseEvent, item: NavItem) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
  event.preventDefault()
  emit('navigate', item)
}

// The sheet.
const sheetOpen = ref(false)
const sheet = useTemplateRef<HTMLDialogElement>('sheet')
const sheetPanel = useTemplateRef<HTMLElement>('sheetPanel')
const sheetDialog = useDialog({
  dialog: sheet,
  panel: sheetPanel,
  show: () => sheetOpen.value,
  dismiss: () => { sheetOpen.value = false },
})
const sheetIn = sheetDialog.open

function choose(kind: 'navigate' | 'action', item: NavItem) {
  sheetOpen.value = false
  if (kind === 'navigate') emit('navigate', item)
  else emit('action', item)
}

function pickWorkspace(id: string | number) {
  sheetOpen.value = false
  emit('selectWorkspace', id)
}

watch(() => props.current, () => { sheetOpen.value = false })

// The on-screen keyboard.
const keyboardOpen = ref(false)
const TEXT_FIELD = 'textarea, [contenteditable=""], [contenteditable="true"], input:not([type=checkbox], [type=radio], [type=button], [type=submit], [type=reset], [type=range], [type=color], [type=file], [type=image])'

function measureKeyboard() {
  if (typeof window === 'undefined') return
  const viewport = window.visualViewport
  const resized = !!viewport && window.innerHeight - viewport.height * viewport.scale > 150
  const focused = document.activeElement
  const typing = focused instanceof HTMLElement && focused.matches(TEXT_FIELD)
    && !!window.matchMedia?.('(pointer: coarse)').matches
  keyboardOpen.value = resized || typing
}

// The page's floating button (PageAction) stands over the bar.
const bar = useTemplateRef<HTMLElement>('bar')
let observer: ResizeObserver | undefined
// Docked, the bar's height; floating, how far it reaches up from the frame's foot.
function reach(element: HTMLElement) {
  if (!props.floating) return element.offsetHeight
  const frame = element.parentElement?.getBoundingClientRect()
  return frame ? Math.round(frame.bottom - element.getBoundingClientRect().top) : element.offsetHeight
}

function publishHeight() {
  const height = keyboardOpen.value || !bar.value ? 0 : reach(bar.value)
  if (height) document.documentElement.style.setProperty('--ik-app-tabs-height', `${height}px`)
  else document.documentElement.style.removeProperty('--ik-app-tabs-height')
}
watch(keyboardOpen, () => requestAnimationFrame(publishHeight))

// Floating, the current tab's pill is one element that slides to the tab
// that becomes current, as Telegram's does; it appears in place on first paint.
const indicator = reactive({ ready: false, style: {} as Record<string, string> })
function placeIndicator() {
  // The sheet opening is not a page change: the pill stays on the page's tab.
  const marked = bar.value?.querySelectorAll<HTMLElement>('.ik-app-tabs__tab--active')
  const active = marked?.length ? marked[marked.length - 1] : undefined
  if (!props.floating || !active) {
    indicator.style = { opacity: '0' }
    return
  }
  indicator.style = {
    width: `${active.offsetWidth}px`,
    height: `${active.offsetHeight}px`,
    transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
  }
  if (!indicator.ready) requestAnimationFrame(() => { indicator.ready = true })
}
watch(() => [props.current, sheetOpen.value], () => nextTick(placeIndicator))

// Every label keeps `--ik-app-tabs-label-pad` clear on both sides inside its
// slot, and so inside the current tab's pill, which is the slot. The slots
// are equal while every label fits its share; a label that does not widens
// its slot to the label and its padding ("Maintenance" next to "Lists"), and
// the other slots share what is left. Only when all of them together do not
// fit the bar (a narrow phone, the phone's own text scaling, a wider fallback
// font) do the labels shrink, every one by the same ratio, so the row keeps
// one size; under LABEL_FLOOR they stop shrinking and end in an ellipsis,
// still inside their padding. An icon or the centre "+" is a slot's least.
const LABEL_FLOOR = 9

function textWidth(label: HTMLElement) {
  const range = document.createRange()
  range.selectNodeContents(label)
  return Math.max(range.getBoundingClientRect().width, label.scrollWidth)
}

function fitLabels() {
  const nav = bar.value
  if (!nav) return
  const tabs = [...nav.querySelectorAll<HTMLElement>('.ik-app-tabs__tab')]
  const labels = tabs.map(tab => tab.querySelector<HTMLElement>('.ik-app-tabs__label'))
  for (const tab of tabs) tab.style.minWidth = ''
  for (const label of labels) if (label) label.style.fontSize = ''
  const room = tabs.reduce((sum, tab) => sum + tab.getBoundingClientRect().width, 0)
  const first = labels.find(label => !!label)
  if (!room || !first) return
  const pad = parseFloat(getComputedStyle(nav).getPropertyValue('--ik-app-tabs-label-pad')) || 0
  const least = tabs.map((tab, i) => Math.max(0, ...[...tab.children]
    .filter(child => child !== labels[i])
    .map(child => (child as HTMLElement).offsetWidth)))
  const needs = (scale: number, widths: number[]) => tabs.map((_, i) => Math.max(least[i]!,
    labels[i] ? Math.ceil(widths[i]! * scale + 2 * pad) : 0))
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
  const base = parseFloat(getComputedStyle(first).fontSize)
  let widths = labels.map(label => (label ? textWidth(label) : 0))
  if (sum(needs(1, widths)) > room) {
    // The largest shared ratio that fits; then a few passes, as letter
    // spacing and hinting do not scale exactly with the size.
    let low = Math.min(1, LABEL_FLOOR / base), high = 1
    for (let step = 0; step < 12; step += 1) {
      const mid = (low + high) / 2
      if (sum(needs(mid, widths)) <= room) low = mid
      else high = mid
    }
    let size = Math.max(LABEL_FLOOR, Math.floor(base * low * 10) / 10)
    for (let pass = 0; pass < 6; pass += 1) {
      for (const label of labels) if (label) label.style.fontSize = `${size}px`
      widths = labels.map(label => (label ? textWidth(label) : 0))
      if (size <= LABEL_FLOOR || sum(needs(1, widths)) <= room) break
      size = Math.max(LABEL_FLOOR, Math.round((size - 0.1) * 10) / 10)
    }
  }
  const wanted = needs(1, widths)
  // At the floor and still too wide: the slots give up what their labels
  // ask past their icons, each its share, and the labels end in an ellipsis
  // inside their padding.
  const over = sum(wanted) - room
  const spare = sum(wanted.map((want, i) => want - least[i]!))
  const keep = over > 0 && spare > 0 ? Math.max(0, 1 - over / spare) : 1
  tabs.forEach((tab, i) => {
    const width = least[i]! + (wanted[i]! - least[i]!) * keep
    tab.style.minWidth = `${Math.floor(width * 100) / 100}px`
  })
}

// New labels (another language, another set of tabs) fit again.
watch(() => [props.moreLabel, ...props.tabs.map(tab => tab.label)].join('\n'), () => nextTick(() => {
  fitLabels()
  placeIndicator()
}))

onMounted(() => {
  measureKeyboard()
  window.visualViewport?.addEventListener('resize', measureKeyboard)
  document.addEventListener('focusin', measureKeyboard)
  document.addEventListener('focusout', deferMeasure)
  if (props.action) document.documentElement.setAttribute('data-ik-tab-action', '')
  if (props.floating) document.documentElement.setAttribute('data-ik-tabs-floating', '')
  if (typeof ResizeObserver !== 'undefined' && bar.value) {
    observer = new ResizeObserver(() => {
      publishHeight()
      fitLabels()
      placeIndicator()
    })
    observer.observe(bar.value)
  }
  publishHeight()
  fitLabels()
  placeIndicator()
  void document.fonts?.ready.then(() => {
    fitLabels()
    placeIndicator()
  })
})

// Focus leaving one field for another passes through the body: measured once it lands.
function deferMeasure() {
  setTimeout(measureKeyboard, 0)
}

onBeforeUnmount(() => {
  window.visualViewport?.removeEventListener('resize', measureKeyboard)
  document.removeEventListener('focusin', measureKeyboard)
  document.removeEventListener('focusout', deferMeasure)
  document.documentElement.removeAttribute('data-ik-tab-action')
  document.documentElement.removeAttribute('data-ik-tabs-floating')
  document.documentElement.style.removeProperty('--ik-app-tabs-height')
  observer?.disconnect()
})

defineExpose({ openSheet: () => { sheetOpen.value = true } })
</script>

<style>
.ik-app-tabs {
  /* The least room either side of a label inside its slot (and its pill). */
  --ik-app-tabs-label-pad: 4px;
  display: flex;
  flex: none;
  align-items: stretch;
  padding: 0 max(2px, env(safe-area-inset-right, 0px))
    var(--ik-app-safe-bottom, env(safe-area-inset-bottom, 0px)) max(2px, env(safe-area-inset-left, 0px));
}

/* Docked; floating, see below. */
.ik-app-tabs:not(.ik-app-tabs--floating) {
  border-top: 1px solid var(--color-border);
  background: var(--ik-app-chrome);
}

.ik-app-tabs__tab {
  appearance: none;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 56px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  text-decoration: none;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.ik-app-tabs__tab:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -4px;
  border-radius: 10px;
}

.ik-app-tabs__tab--active {
  color: var(--color-brand, var(--color-text-strong));
}

.ik-app-tabs__icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 44px;
  height: 26px;
  border-radius: 13px;
  transition: background-color .15s ease;
}

.ik-app-tabs__tab--active .ik-app-tabs__icon {
  background: color-mix(in srgb, var(--color-brand, #888) 16%, transparent);
}

.ik-app-tabs__icon > svg {
  width: 21px;
  height: 21px;
}

.ik-app-tabs__label {
  box-sizing: border-box;
  max-width: calc(100% - 2 * var(--ik-app-tabs-label-pad, 4px));
  overflow: hidden;
  font-size: 11px;
  font-weight: 500;
  line-height: 13px;
  letter-spacing: -.005em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-app-tabs__badge {
  position: absolute;
  top: -4px;
  left: 27px;
  box-sizing: border-box;
  min-width: 17px;
  max-width: 34px;
  height: 17px;
  padding: 0 4px;
  overflow: hidden;
  border: 2px solid var(--ik-app-chrome);
  border-radius: 9px;
  background: var(--color-danger, #e5484d);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  line-height: 13px;
  text-align: center;
  text-overflow: clip;
  white-space: nowrap;
}

.ik-app-tabs__dot {
  position: absolute;
  top: 0;
  left: 29px;
  width: 9px;
  height: 9px;
  border: 2px solid var(--ik-app-chrome);
  border-radius: 50%;
  background: var(--color-danger, #e5484d);
}

/* The centre "+": a raised brand disc in its own slot. */
.ik-app-tabs__plus {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: var(--color-brand, var(--color-text-strong));
  color: var(--color-on-brand, #111);
  box-shadow: 0 6px 18px rgba(0, 0, 0, .35);
}

.ik-app-tabs__plus > svg {
  width: 24px;
  height: 24px;
  stroke-width: 2.25;
}

.ik-app-tabs__action:active .ik-app-tabs__plus {
  background: var(--color-brand-pressed, var(--color-brand));
}

/* The page's floating button stands over the bar; with the centre "+" the bar has it. */
.ik-button.ik-page-action--floating {
  bottom: calc(14px + var(--ik-app-tabs-height, env(safe-area-inset-bottom, 0px)));
}

html[data-ik-tab-action] :is(.ik-button.ik-page-action--floating, .ak-action-button.ak-floating-action) {
  display: none;
}

/* Floating (`floating`): a fully rounded pill inset from the edges and over
   the foot's safe area, the page scrolling on under it, as Telegram's. A
   solid surface, not glass: a busy list under see-through chrome made the
   tabs hard to read. A subtle edge and one soft, low shadow, the More
   panel's too, which stands on the same edges (`--ik-app-tabs-inset`, at
   most `--ik-app-tabs-max`). The tabs sit `--ik-app-tabs-pad` in from every
   side, so their pills are the bar's curve that much in (concentric). */
html[data-ik-tabs-floating] {
  --ik-app-float-surface: var(--color-surface-raised);
  --ik-app-float-shadow: 0 4px 12px -2px rgba(0, 0, 0, .35);
  --ik-app-tabs-inset: 20px;
  --ik-app-tabs-max: 420px;
  --ik-app-tabs-pad: 3px;
}

@media (max-width: 374px) {
  html[data-ik-tabs-floating] {
    --ik-app-tabs-inset: 8px;
  }
}

.ik-app-tabs.ik-app-tabs--floating {
  /* Clear of the pill's 24px curve at the label's baseline, with air. */
  --ik-app-tabs-label-pad: 10px;
  position: absolute;
  right: calc(var(--ik-app-tabs-inset, 20px) + env(safe-area-inset-right, 0px));
  bottom: max(10px, calc(var(--ik-app-safe-bottom, env(safe-area-inset-bottom, 0px)) - 6px));
  left: calc(var(--ik-app-tabs-inset, 20px) + env(safe-area-inset-left, 0px));
  z-index: 15;
  box-sizing: border-box;
  max-width: var(--ik-app-tabs-max, 420px);
  margin: 0 auto;
  padding: var(--ik-app-tabs-pad, 3px);
  border: 1px solid var(--inator-glass-border, var(--color-border));
  border-radius: 999px;
  background: var(--ik-app-float-surface, var(--color-surface-raised));
  box-shadow: var(--ik-app-float-shadow);
}

.ik-app-tabs--floating .ik-app-tabs__tab {
  /* Equal slots, as Telegram's, while every label fits its share (fitLabels). */
  flex: 1 1 0;
  height: 48px;
  border-radius: 24px;
  transition: background-color .15s ease, color .15s ease;
}

.ik-app-tabs--floating .ik-app-tabs__tab:focus-visible {
  border-radius: 24px;
}

/* The current tab: a pill behind its icon and label, not the colour alone.
   One pill for the bar, sliding to the tab that becomes current. */
.ik-app-tabs__indicator {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 0;
  border-radius: 24px;
  background: color-mix(in srgb, var(--color-brand, #888) 20%, rgba(255, 255, 255, .07));
  pointer-events: none;
}

.ik-app-tabs__indicator--ready {
  transition: transform .28s cubic-bezier(.3, .7, .2, 1), width .28s cubic-bezier(.3, .7, .2, 1);
}

.ik-app-tabs--floating .ik-app-tabs__tab {
  position: relative;
  z-index: 1;
}

.ik-app-tabs--floating .ik-app-tabs__tab .ik-app-tabs__icon,
.ik-app-tabs--floating .ik-app-tabs__tab .ik-app-tabs__label {
  transition: color .2s ease;
}

.ik-app-tabs--floating .ik-app-tabs__tab .ik-app-tabs__icon {
  transition: color .2s ease, transform .32s cubic-bezier(.34, 1.56, .64, 1);
}

@media (prefers-reduced-motion: reduce) {
  .ik-app-tabs__indicator--ready,
  .ik-app-tabs--floating .ik-app-tabs__tab .ik-app-tabs__icon,
  .ik-app-tabs--floating .ik-app-tabs__tab .ik-app-tabs__label {
    transition: none;
  }
}

.ik-app-tabs--floating .ik-app-tabs__tab--active .ik-app-tabs__icon {
  background: transparent;
}

.ik-app-tabs--floating .ik-app-tabs__label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: -.01em;
}

/* On the floating pill the badge stands on its own, without a ring. */
.ik-app-tabs--floating :is(.ik-app-tabs__badge, .ik-app-tabs__dot) {
  border-color: transparent;
  background-clip: padding-box;
}

/* The page's floating button above the pill's right end, as Telegram's
   compose button, and as round as the pill. The root (v1)
   FloatingActionButton too, where a page still has one (ui-kit#223). */
html[data-ik-tabs-floating] .ik-button.ik-page-action--floating {
  --ik-button-radius: 21px;
}

html[data-ik-tabs-floating] .ak-action-button.ak-floating-action {
  border-radius: 21px;
}

html[data-ik-tabs-floating] :is(.ik-button.ik-page-action--floating, .ak-action-button.ak-floating-action) {
  right: calc(20px + env(safe-area-inset-right, 0px));
  bottom: calc(12px + var(--ik-app-tabs-height, env(safe-area-inset-bottom, 0px)));
}

@media (max-width: 374px) {
  html[data-ik-tabs-floating] :is(.ik-button.ik-page-action--floating, .ak-action-button.ak-floating-action) {
    right: calc(8px + env(safe-area-inset-right, 0px));
  }
}

/* The More sheet: a modal dialog on the top layer, its panel rising from the foot. */
.ik-app-sheet {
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
  color: var(--color-text);
  overflow: hidden;
}

.ik-app-sheet::backdrop {
  background: rgba(0, 0, 0, .4);
  opacity: 0;
  transition: opacity .22s ease;
}

.ik-app-sheet--open::backdrop {
  opacity: 1;
}

/* The dialog focuses the panel, not its first row: on a phone that row
   would open lit up as if chosen. Tab still walks into the rows. */
.ik-app-sheet__panel:focus { outline: none; }

.ik-app-sheet__panel {
  --ik-app-chrome: var(--color-surface-raised);
  /* The panel's height and frame, which AppMoreSheet works its lists'
     heights out from. The grip: its 4px bar and the 2px + 8px around it. */
  --ik-app-sheet-max-height: 85dvh;
  --ik-app-sheet-pad-top: 6px;
  --ik-app-sheet-pad-bottom: calc(10px + var(--ik-app-safe-bottom, env(safe-area-inset-bottom, 0px)));
  --ik-app-sheet-border: 0px;
  --ik-app-sheet-grip: 14px;
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-height: var(--ik-app-sheet-max-height);
  padding: var(--ik-app-sheet-pad-top) 8px var(--ik-app-sheet-pad-bottom);
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: 16px 16px 0 0;
  background: var(--color-surface-raised);
  box-shadow: 0 -12px 40px rgba(0, 0, 0, .45);
  transform: translateY(100%);
  transition: transform .24s cubic-bezier(.32, .72, 0, 1);
}

.ik-app-sheet--open > .ik-app-sheet__panel {
  transform: none;
}

.ik-app-sheet__grip {
  flex: none;
  width: 36px;
  height: 4px;
  margin: 2px auto 8px;
  border-radius: 2px;
  background: var(--color-border-strong, var(--color-border));
  touch-action: none;
}

/* With the floating bar the sheet floats too: a card above the bar on its
   edges, growing out of More's corner instead of a strip rising from the
   edge; solid as the bar, with its shadow. Its cards sit 9px in (the 1px
   edge, 6px of panel, 2px of list) on a radius 9px less than its 24px, and
   their pills (AppMoreSheet) 3px further in on one 3px less. */
html[data-ik-tabs-floating] .ik-app-sheet__panel {
  --ik-app-sheet-max-height: min(70dvh, calc(100dvh - var(--ik-app-tabs-height, 72px) - 32px));
  --ik-app-sheet-grip: 0px;
  --ik-app-sheet-pad-bottom: 6px;
  --ik-app-sheet-border: 1px;
  --ik-app-sheet-radius: 24px;
  --ik-app-sheet-pad-x: 6px;
  right: calc(var(--ik-app-tabs-inset, 20px) + env(safe-area-inset-right, 0px));
  bottom: calc(var(--ik-app-tabs-height, 72px) + 8px);
  left: calc(var(--ik-app-tabs-inset, 20px) + env(safe-area-inset-left, 0px));
  max-width: var(--ik-app-tabs-max, 420px);
  margin-inline: auto;
  padding: var(--ik-app-sheet-pad-top) var(--ik-app-sheet-pad-x) var(--ik-app-sheet-pad-bottom);
  /* Neutral: the bar below wears the brand-tinted edge, and two of them 8px apart read as one doubled frame. */
  border: var(--ik-app-sheet-border) solid rgba(255, 255, 255, .08);
  border-radius: var(--ik-app-sheet-radius);
  background: var(--ik-app-float-surface, var(--color-surface-raised));
  box-shadow: var(--ik-app-float-shadow);
  transform: translateY(12px) scale(.92);
  transform-origin: 92% 100%;
  opacity: 0;
  transition: transform .26s cubic-bezier(.3, 1.25, .4, 1), opacity .16s ease;
}

html[data-ik-tabs-floating] .ik-app-sheet--open > .ik-app-sheet__panel {
  transform: none;
  opacity: 1;
}

html[data-ik-tabs-floating] .ik-app-sheet__grip {
  display: none;
}

.ik-app-tabs--floating .ik-app-tabs__tab--pressed {
  color: var(--color-text-strong);
}

/* Press feedback while the finger is down: only the icon gives a little
   and springs back. No wash, so nothing fights the sliding indicator, and
   the label is left alone so its text stays crisp. */
.ik-app-tabs--floating .ik-app-tabs__tab {
  -webkit-tap-highlight-color: transparent;
}

.ik-app-tabs--floating .ik-app-tabs__tab:active .ik-app-tabs__icon {
  transform: scale(.86);
  transition: color .2s ease, transform .1s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .ik-app-tabs__icon,
  .ik-app-sheet::backdrop,
  .ik-app-sheet__panel {
    transition: none;
  }
}
</style>
