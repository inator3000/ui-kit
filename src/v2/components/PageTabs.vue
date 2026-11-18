<template>
  <div v-if="shown" class="ik-page-tabs" :class="{ 'ik-page-tabs--reorderable': canReorder }">
    <div class="ik-page-tabs__strip">
      <div
        ref="list"
        class="ik-page-tabs__list"
        :class="{ 'ik-page-tabs__list--before': hidden.before, 'ik-page-tabs__list--after': hidden.after }"
        role="tablist"
        :aria-label="ariaLabel"
        @keydown="onKeydown"
        @scroll.passive="onScroll"
        @wheel="onWheel"
        @pointerdown="arrived"
      >
        <template v-for="(group, at) in grouped" :key="group.key">
          <span v-if="at > 0" class="ik-page-tabs__divider" aria-hidden="true" />
          <div :ref="element => setContainer(at, element)" class="ik-page-tabs__group" role="presentation">
            <button
              v-for="(tab, index) in group.tabs"
              :id="tabId(tab.id)"
              :key="String(tab.id)"
              type="button"
              class="ik-page-tabs__tab"
              :class="{ 'ik-page-tabs__tab--active': tab.id === modelValue }"
              role="tab"
              :aria-selected="tab.id === modelValue"
              :aria-controls="panelId"
              :tabindex="tab.id === focusable ? 0 : -1"
              :disabled="disabled"
              :data-tab-id="String(tab.id)"
              :title="clipped.has(String(tab.id)) ? tab.label : undefined"
              v-bind="reorder.item(index)"
              @click="select(tab)"
            >
              <Icon v-if="tab.icon" class="ik-page-tabs__icon" :name="tab.icon" :size="14" />
              <span class="ik-page-tabs__label">
                <slot name="tab" :tab="tab" :active="tab.id === modelValue">{{ tab.label }}</slot>
              </span>
            </button>
          </div>
        </template>
      </div>
      <!-- The tablist's own keys move along it; these are a finger's and a mouse's. -->
      <button
        v-show="hidden.before && !held"
        type="button"
        tabindex="-1"
        class="ik-page-tabs__more ik-page-tabs__more--before"
        aria-label="Previous pages"
        @click="page(-1)"
      >
        <span class="ik-page-tabs__more-face"><Icon name="back" :size="18" /></span>
      </button>
      <button
        v-show="hidden.after && !held"
        type="button"
        tabindex="-1"
        class="ik-page-tabs__more ik-page-tabs__more--after"
        aria-label="More pages"
        @click="page(1)"
      >
        <span class="ik-page-tabs__more-face"><Icon name="forward" :size="18" /></span>
      </button>
    </div>
    <div v-if="$slots.tools" class="ik-page-tabs__tools">
      <slot name="tools" />
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
// The pages of a dashboard as tabs under its header: a tablist (←, →, Home
// and End move to a tab and open it; Tab leaves from the open one) that
// scrolls sideways when it is longer than the row. While there is one tab
// it is not drawn at all (the page reads as it would with no pages), unless
// `showSingle`: an editing mode whose `tools` (Add page, a page's ⋮) stand
// right after the last tab, as a browser's new-tab button, and stay beside
// the strip while it scrolls; on a touch screen each tool button is hit
// 44px wide and tall. Tabs with a `group` stand together in the order of
// `groups` (or of their first tab), a thin divider between two groups (the
// workspace's pages, then a member's own, each with an `icon`).
// A long name is cut with an ellipsis at `--ik-page-tabs-tab-max-width`
// (its whole in the accessible name, and the title of a tab it is cut in). The strip scrolls by
// a swipe, a trackpad, Shift+wheel or a plain wheel over it; a side with
// tabs out of view fades under a chevron button (Previous pages, More
// pages: a strip's width along, out of the Tab order as the tablist's own
// keys move along it), and the open tab is brought into view clear of it
// as the strip appears and whenever another one opens.
// `reorderable`: a tab is dragged to another place within its group
// (useReorderLists: a lifted copy, a slot, the others sliding aside), or
// moved with Alt+← and Alt+→; `reorder` then hands the group's ids in their
// new order. A tab never goes into another group.
import { computed, nextTick, onBeforeUnmount, reactive, ref, useId, useTemplateRef, watch } from 'vue'
import { useReorderLists } from '../composables/useReorder'
import Icon from './Icon.vue'
import type { PageTab } from './pageTabs'

const props = withDefaults(defineProps<{
  /** The open tab's id. */
  modelValue: T | null
  tabs: PageTab<T>[]
  /** The groups' order by their keys; left out, the order of their first tabs. */
  groups?: string[]
  /** The tablist's name for a screen reader. */
  ariaLabel?: string
  /** The id of the panel the tabs show (`aria-controls`). */
  panelId?: string
  /** Draw the strip for one tab too (an editing mode, with its `tools`). */
  showSingle?: boolean
  /** Tabs are dragged to another place within their group. */
  reorderable?: boolean
  disabled?: boolean
  /** The tabs' element ids start with it (`<prefix>-<tab id>`); left out, one of the page's own. */
  idPrefix?: string
}>(), {
  groups: undefined,
  ariaLabel: 'Pages',
  panelId: undefined,
  showSingle: false,
  reorderable: false,
  disabled: false,
  idPrefix: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [id: T]
  /** A group's tabs in their new order (`group` is the tabs' `group`, or undefined). */
  reorder: [group: string | undefined, ids: T[]]
}>()

defineSlots<{
  tab?: (props: { tab: PageTab<T>, active: boolean }) => unknown
  tools?: () => unknown
}>()

const ownPrefix = useId()
const tabId = (id: T) => `${props.idPrefix ?? ownPrefix}-${String(id)}`

const shown = computed(() => props.tabs.length > 1 || props.showSingle)

const grouped = computed(() => {
  const keys: (string | undefined)[] = [...(props.groups ?? [])]
  for (const tab of props.tabs) {
    if (!keys.includes(tab.group)) keys.push(tab.group)
  }
  return keys
    .map(key => ({ key: key ?? '', group: key, tabs: props.tabs.filter(tab => tab.group === key) }))
    .filter(group => group.tabs.length > 0)
})
const ordered = computed(() => grouped.value.flatMap(group => group.tabs))
// The tab Tab reaches: the open one, else the first.
const focusable = computed(() => ordered.value.some(tab => tab.id === props.modelValue)
  ? props.modelValue
  : ordered.value[0]?.id ?? null)

const containers = ref<(HTMLElement | null)[]>([])
function setContainer(at: number, element: unknown) {
  containers.value[at] = element instanceof HTMLElement ? element : null
}

const canReorder = computed(() => props.reorderable && !props.disabled)
const reorder = useReorderLists({
  containers: () => containers.value.slice(0, grouped.value.length),
  enabled: canReorder,
  // Within its own group only.
  accepts: () => false,
  label: place => grouped.value[place.list]?.tabs[place.index]?.label ?? '',
  onMove(from, to) {
    const group = grouped.value[from.list]
    if (!group || from.list !== to.list) return
    const ids = group.tabs.map(tab => tab.id)
    const [id] = ids.splice(from.index, 1)
    ids.splice(to.index, 0, id)
    emit('reorder', group.group, ids)
  },
})

function select(tab: PageTab<T>) {
  if (tab.id !== props.modelValue) emit('update:modelValue', tab.id)
}

function focusTab(id: T) {
  // The strip scrolls to it, clear of the fade: the browser's own scroll on
  // focus would stop that halfway (a tab partly in view stayed there).
  void nextTick(() => {
    document.getElementById(tabId(id))?.focus({ preventScroll: true })
    reveal('smooth', id)
  })
}

function onKeydown(event: KeyboardEvent) {
  const tabs = ordered.value
  const element = (event.target as Element | null)?.closest?.('[role="tab"]') as HTMLElement | null
  const current = tabs.findIndex(tab => String(tab.id) === element?.dataset.tabId)
  if (current < 0) return
  if (event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    if (!canReorder.value) return
    event.preventDefault()
    const list = grouped.value.findIndex(group => group.tabs.includes(tabs[current]))
    const index = grouped.value[list].tabs.indexOf(tabs[current])
    reorder.move({ list, index }, { list, index: index + (event.key === 'ArrowRight' ? 1 : -1) })
    focusTab(tabs[current].id)
    return
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return
  const last = tabs.length - 1
  const next = event.key === 'Home'
    ? 0
    : event.key === 'End'
      ? last
      : event.key === 'ArrowRight'
        ? (current >= last ? 0 : current + 1)
        : event.key === 'ArrowLeft'
          ? (current <= 0 ? last : current - 1)
          : -1
  if (next < 0) return
  event.preventDefault()
  const tab = tabs[next]
  select(tab)
  focusTab(tab.id)
}

// The strip, scrolled: which sides hide tabs (faded), and the open tab kept
// in view clear of a fade.
const list = useTemplateRef<HTMLElement>('list')
const hidden = reactive({ before: false, after: false })
// The tabs whose names are cut (their title is the whole name).
const clipped = ref(new Set<string>())
// Clear of a side's chevron (its button reaches 49px into the strip).
const FADE = 52
function measure() {
  const element = list.value
  if (!element) return
  const end = element.scrollWidth - element.clientWidth
  hidden.before = element.scrollLeft > 1
  hidden.after = end - element.scrollLeft > 1
}
function measureNames() {
  const element = list.value
  if (!element) return
  const cut = new Set<string>()
  for (const tab of element.querySelectorAll<HTMLElement>('.ik-page-tabs__tab')) {
    const label = tab.querySelector<HTMLElement>('.ik-page-tabs__label')
    if (label && label.scrollWidth > label.clientWidth + 0.5) cut.add(tab.dataset.tabId ?? '')
  }
  if (cut.size !== clipped.value.size || [...cut].some(id => !clipped.value.has(id))) clipped.value = cut
}
// Where the last reveal took the strip from and to: one the user has moved
// elsewhere since (a wheel, a swipe, a drag) a face loading later leaves
// where it is; one still on its way (a smooth scroll) is not moved. Once
// there, or once the user turns a wheel or touches the strip, only `to` is.
let revealed: { from: number, to: number } | null = null
function arrived() {
  if (revealed) revealed.from = revealed.to
}
function onScroll() {
  const element = list.value
  if (element && revealed && Math.abs(element.scrollLeft - revealed.to) < 1) arrived()
  measure()
}
function reveal(behavior: ScrollBehavior, id: T | null = props.modelValue) {
  const element = list.value
  const tab = id === null ? null : document.getElementById(tabId(id))
  if (!element || !tab || !element.contains(tab)) return
  const box = element.getBoundingClientRect()
  const at = tab.getBoundingClientRect()
  const left = at.left - box.left + element.scrollLeft
  const right = left + at.width
  const view = element.clientWidth
  let to = element.scrollLeft
  if (left - FADE < to) to = left - FADE
  else if (right + FADE > to + view) to = Math.min(left - FADE, right + FADE - view)
  to = Math.max(0, Math.min(to, element.scrollWidth - view))
  revealed = { from: element.scrollLeft, to }
  if (Math.abs(to - element.scrollLeft) >= 1) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    element.scrollTo({ left: to, behavior: reduced ? 'instant' : behavior })
  }
  measure()
}
// A chevron: the strip moves on by its width less a tab's worth, so the
// tab cut at that side is still in view.
function page(direction: 1 | -1) {
  const element = list.value
  if (!element) return
  arrived()
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  element.scrollBy({ left: direction * Math.max(element.clientWidth - 2 * FADE, FADE), behavior: reduced ? 'instant' : 'smooth' })
}
// While a tab is dragged the chevrons step aside (its slot is drawn whole
// at either end; holding it at an edge scrolls the strip).
const held = computed(() => reorder.dragging.value !== null)
// A plain wheel turned over a strip that scrolls sideways scrolls it (a
// mouse has no other way along); at the strip's end the page scrolls on.
function onWheel(event: WheelEvent) {
  arrived()
  const element = list.value
  if (!element || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
  const end = element.scrollWidth - element.clientWidth
  if (end <= 1) return
  const delta = event.deltaMode === 2
    ? event.deltaY * element.clientWidth
    : event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
  if ((delta < 0 && element.scrollLeft <= 0) || (delta > 0 && element.scrollLeft >= end - 1)) return
  event.preventDefault()
  element.scrollLeft += delta
}

// The strip's own box (narrower: the tools appearing, the window) keeps the
// open tab in view; its groups' (a name, an icon, a slot's content) only
// re-measure, so a drop leaves the strip where the drag took it. The fonts
// arriving (font-display: swap) re-measure and bring the open tab back.
let resized: ResizeObserver | undefined
let width = 0
function onResize() {
  const element = list.value
  if (!element) return
  if (element.clientWidth !== width) {
    width = element.clientWidth
    reveal('instant')
  }
  measure()
  measureNames()
}
// A face loaded (Inter swapping in, or a Cyrillic or mono face a card drew
// later): measured again; the open tab brought back unless the user has
// moved the strip since.
function onFonts() {
  measure()
  measureNames()
  const element = list.value
  const at = element?.scrollLeft ?? 0
  if (!revealed || (at >= Math.min(revealed.from, revealed.to) - 1 && at <= Math.max(revealed.from, revealed.to) + 1)) reveal('instant')
}
watch([list, () => containers.value.slice(0, grouped.value.length)], ([element, groups]) => {
  resized?.disconnect()
  resized = undefined
  if (!element) return
  width = element.clientWidth
  if (typeof ResizeObserver === 'function') {
    resized = new ResizeObserver(onResize)
    resized.observe(element)
    for (const group of groups) if (group) resized.observe(group)
  }
}, { flush: 'post' })
watch(list, (element) => {
  if (!element) return
  measureNames()
  reveal('instant')
}, { flush: 'post' })
const fonts = typeof document !== 'undefined' ? document.fonts : undefined
fonts?.addEventListener?.('loadingdone', onFonts)
watch(() => props.modelValue, () => reveal('smooth'), { flush: 'post' })
// Tabs added, removed or renamed (not reordered: a drag scrolls on its own).
watch(() => props.tabs.map(tab => `${String(tab.id)}\u0000${tab.label}`).sort().join('\u0001'), () => {
  measureNames()
  reveal('instant')
}, { flush: 'post' })
onBeforeUnmount(() => {
  resized?.disconnect()
  fonts?.removeEventListener?.('loadingdone', onFonts)
})

defineExpose({ tabId })
</script>

<style>
.ik-page-tabs {
  display: flex;
  min-width: 0;
  align-items: stretch;
  gap: 4px;
  border-bottom: 1px solid var(--color-border, rgba(255, 255, 255, .08));
}
/* The strip is as wide as its tabs (the tools right after them) up to the
   row. It clips what it scrolls, so it reaches a little past the row (its
   padding, taken back by the margin) and over the row's line: a dragged
   tab's slot, a focus ring and the open tab's underline are drawn whole at
   either end. */
.ik-page-tabs__strip {
  position: relative;
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
}
.ik-page-tabs__list {
  display: flex;
  flex: 0 1 auto;
  min-width: 0;
  align-items: stretch;
  gap: 2px;
  margin: -3px -3px -1px;
  padding: 3px 3px 1px;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  --ik-page-tabs-fade: 24px;
}
/* A side that hides tabs fades out. */
.ik-page-tabs__list--before {
  mask-image: linear-gradient(to right, transparent, #000 var(--ik-page-tabs-fade));
}
.ik-page-tabs__list--after {
  mask-image: linear-gradient(to left, transparent, #000 var(--ik-page-tabs-fade));
}
.ik-page-tabs__list--before.ik-page-tabs__list--after {
  mask-image: linear-gradient(to right, transparent, #000 var(--ik-page-tabs-fade), #000 calc(100% - var(--ik-page-tabs-fade)), transparent);
}
.ik-page-tabs__list::-webkit-scrollbar {
  display: none;
}
/* A side that hides tabs: a plain chevron over the canvas's colour fading
   into the tabs, the strip's whole height but for the open tab's underline,
   so the underline still shows under it. No chrome round it; the button is
   the hit, 49px wide (44px tall on a touch screen, below), within the strip
   so it takes nothing of a tool's reach beside it. */
.ik-page-tabs__more {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  width: 49px;
  padding: 0 0 2px;
  border: 0;
  background: linear-gradient(to var(--ik-page-tabs-more-to), var(--ik-page-tabs-backdrop, var(--color-surface-0, #131316)) 58%, transparent) top / 100% calc(100% - 2px) no-repeat;
  color: var(--color-text-strong, var(--color-text));
  cursor: pointer;
}
.ik-page-tabs__more--before {
  left: 0;
  justify-content: flex-start;
  --ik-page-tabs-more-to: right;
}
.ik-page-tabs__more--after {
  right: 0;
  justify-content: flex-end;
  --ik-page-tabs-more-to: left;
}
/* The tablist reaches 3px past the strip (room for a focus ring): the
   backdrop covers that too, so nothing of a tab shows outside the chevron.
   Not a hit: that is a tool's beside the strip. */
.ik-page-tabs__more::after {
  position: absolute;
  top: 0;
  bottom: 2px;
  width: 3px;
  background: var(--ik-page-tabs-backdrop, var(--color-surface-0, #131316));
  pointer-events: none;
  content: '';
}
.ik-page-tabs__more--before::after {
  right: 100%;
}
.ik-page-tabs__more--after::after {
  left: 100%;
}
.ik-page-tabs__more-face {
  display: grid;
  place-items: center;
  width: 14px;
  height: 28px;
  border-radius: 6px;
  pointer-events: none;
}
/* The glyph's centre 7px in from the strip's edge, its focus ring (drawn
   inside the face) within the strip; the button is the hit. */
.ik-page-tabs__more-face .ik-icon {
  margin: 0 -2px;
}
.ik-page-tabs__more-face svg {
  stroke-width: 2.25;
}
/* A mouse's: a finger's tap would leave it lit. */
@media (hover: hover) and (pointer: fine) {
  .ik-page-tabs__more:hover {
    color: var(--color-brand, #f5a524);
  }
}
.ik-page-tabs__more:focus-visible {
  outline: none;
}
.ik-page-tabs__more:focus-visible .ik-page-tabs__more-face {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #f5a524) 62%, transparent);
  outline-offset: -2px;
}
.ik-page-tabs__group {
  position: relative;
  display: flex;
  flex: none;
  align-items: stretch;
  gap: 2px;
}
.ik-page-tabs__divider {
  flex: none;
  align-self: center;
  width: 1px;
  height: 18px;
  margin: 0 6px;
  background: var(--color-border, rgba(255, 255, 255, .12));
}
.ik-page-tabs__tab {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  max-width: var(--ik-page-tabs-tab-max-width, 15rem);
  min-height: 40px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px 8px 0 0;
  background: transparent;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.ik-page-tabs__tab::after {
  position: absolute;
  right: 12px;
  bottom: -1px;
  left: 12px;
  height: 2px;
  border-radius: 2px;
  background: transparent;
  content: '';
}
.ik-page-tabs__tab:hover:not(:disabled),
.ik-page-tabs__tab--active {
  color: var(--color-text-strong, var(--color-text));
}
.ik-page-tabs__tab--active::after {
  background: var(--color-brand, #f5a524);
}
.ik-page-tabs__tab:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #f5a524) 62%, transparent);
  outline-offset: -2px;
}
.ik-page-tabs__tab:disabled {
  cursor: default;
  opacity: .6;
}
.ik-page-tabs--reorderable .ik-page-tabs__tab {
  cursor: grab;
}
.ik-page-tabs__icon {
  flex: none;
}
.ik-page-tabs__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ik-page-tabs__tools {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
/* A finger hits a tool at least 44px square: its button reaches past its
   edges (6px for a 32px one; the inset is from inside its 1px border), the
   reaches of two tools side by side meeting in the gap between them, and
   the first one's meeting the last tab. */
@media (pointer: coarse) {
  .ik-page-tabs {
    gap: 6px;
  }
  /* 44px tall too, past the strip's 40px by 2px up and down. */
  .ik-page-tabs__more::before {
    position: absolute;
    inset: -2px 0;
    content: '';
  }
  .ik-page-tabs__tools {
    gap: 12px;
  }
  .ik-page-tabs__tools .ik-button {
    position: relative;
  }
  .ik-page-tabs__tools .ik-button::before {
    position: absolute;
    inset: min(-1px, calc((var(--ik-button-height, 32px) - 44px) / 2 - 1px));
    content: '';
  }
}
</style>
