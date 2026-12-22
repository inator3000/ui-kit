<template>
  <div ref="anchor" class="ik-selection-bar-room" :style="{ height: `${room}px` }" />
  <Teleport to="body">
    <div
      ref="bar"
      class="ik-selection-bar"
      :class="{ 'ik-selection-bar--stacked': stacked }"
      role="toolbar"
      :aria-label="label"
      :style="place"
    >
      <div class="ik-selection-bar__lead">
        <span class="ik-selection-bar__count" aria-live="polite">
          <strong class="ik-selection-bar__fit" :data-reserve="countText(9999)">{{ countText(count) }}</strong>
          <span v-if="loadedOf" class="ik-selection-bar__fit ik-selection-bar__scope" :data-reserve="fourDigits(loadedOf)">{{ loadedOf }}</span>
        </span>
        <Button v-if="pickAllShown" size="small" variant="ghost" :disabled="busy" @click="emit('pickAll', !allPicked)">
          <span class="ik-selection-bar__fit" :data-reserve="pickAllRoom">{{ pickAllText }}</span>
        </Button>
      </div>
      <span v-if="slots.actions" class="ik-selection-bar__rule" aria-hidden="true" />
      <div v-if="slots.actions" class="ik-selection-bar__actions">
        <slot name="actions" />
      </div>
      <span class="ik-selection-bar__rule" aria-hidden="true" />
      <Button
        size="small"
        variant="quiet"
        icon-only
        class="ik-selection-bar__done"
        :aria-label="doneLabel"
        :title="doneLabel"
        :disabled="busy"
        @click="emit('done')"
      >
        <template #icon>
          <svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
        </template>
      </Button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
// The bar of a list while rows are picked: how many ("3 selected"),
// Select all / Clear ("Select all 214" under a paged search that finds more
// than is loaded, `allCount` from `useRowSelection` with `matchAll`: all the
// search finds, not the loaded ones), what can be done to them all at
// once (`#actions`: small Buttons and ActionMenus), and a ✕ that leaves
// selection (named `doneLabel`, "Done").
//
// A surface of its own over the page, never part of it: the kit's raised
// surface with a frame, a 14px radius and a deep shadow, fixed 16px above
// the window's bottom and the safe area (over a phone's tab bar while one
// is up, `--ik-app-tabs-height`), whatever the page's length: a short list
// does not pull it up to its last row. It is rendered on the
// body (no transform of the page moves it) and lines up with where it is
// placed in the page, the column it stands in (a sidebar keeps its place);
// there it leaves room as tall as itself, so the last rows scroll out from
// under it.
//
// On a desktop it is one row as wide as what it holds, centred in the
// column and at most the column less 24px a side (past that it stacks as
// on a phone):
// the count and Select all, a rule, the actions borderless, icon and word,
// a `tone="danger"` one red at rest after a rule of its own, a rule, ✕.
// The count keeps the room of "9999 selected" (and Select all the room of
// Clear), so nothing moves while rows are picked. On a phone, 8px from
// the screen's edges, the count, Select all and ✕ share a line and the
// actions fill the one under it in equal columns, each its icon over its
// word. In a PageShell, the phone's floating PageAction steps aside while
// it stands: the bar takes its place at the bottom, and its actions are
// what can be done while rows are picked.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, onScopeDispose, onUpdated, ref, useSlots, useTemplateRef } from 'vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import Button from './Button.vue'
import { PAGE_SHELL } from './pageShell'

const props = withDefaults(defineProps<{
  /** How many rows are picked. */
  count: number
  /** Every row that can be picked is (Select all turns to Clear). */
  allPicked?: boolean
  /**
   * How many Select all picks, loaded or not, while the search finds more
   * than is loaded (`useRowSelection`'s `allCount` with `matchAll`): Select
   * all then reads "Select all 214". Left out, it reads "Select all".
   */
  allCount?: number | null
  /** @deprecated "8 loaded of 214" beside the count; say how many Select all picks (`allCount`) instead. */
  loadedOf?: string
  /** An action runs: Select all and Done wait for it. */
  busy?: boolean
  /** The toolbar's name: "Selected things". */
  label?: string
  /** The bar's Select all / Clear; `false` leaves it out. */
  pickAll?: boolean
  countText?: (count: number) => string
  selectAllLabel?: string
  /** "Select all 214": the words of Select all with `allCount`. */
  selectAllCountLabel?: (count: number) => string
  /** @deprecated With `loadedOf`: "Select all loaded". */
  selectAllLoadedLabel?: string
  clearLabel?: string
  doneLabel?: string
}>(), {
  allPicked: false,
  allCount: null,
  loadedOf: '',
  busy: false,
  label: 'Selection',
  pickAll: true,
  countText: (count: number) => `${count} selected`,
  selectAllLabel: 'Select all',
  selectAllCountLabel: (count: number) => `Select all ${count}`,
  selectAllLoadedLabel: 'Select all loaded',
  clearLabel: 'Clear',
  doneLabel: 'Done',
})

const emit = defineEmits<{
  /** Select all (true) or Clear (false). */
  pickAll: [on: boolean]
  /** Done: leave selection. */
  done: []
}>()

defineSlots<{
  /** What can be done to the picked rows: small Buttons, ActionMenus. */
  actions?(): unknown
}>()

const slots = useSlots()
const pickAllShown = computed(() => props.pickAll)
const pickAllOn = computed(() => {
  if (typeof props.allCount === 'number') return props.selectAllCountLabel(props.allCount)
  return props.loadedOf ? props.selectAllLoadedLabel : props.selectAllLabel
})
const pickAllText = computed(() => (props.allPicked ? props.clearLabel : pickAllOn.value))
const pickAllOther = computed(() => (props.allPicked ? pickAllOn.value : props.clearLabel))
// "Select all 214" keeps the room of four digits: the count may grow as pages load.
const pickAllRoom = computed(() => (typeof props.allCount === 'number' ? fourDigits(pickAllOn.value) : pickAllOther.value))

// "8 loaded of 214" as wide as it will be with four-digit numbers.
function fourDigits(text: string) {
  return text.replace(/\d+/g, digits => '0'.repeat(Math.max(4, digits.length)))
}
const anchor = useTemplateRef<HTMLElement>('anchor')
const bar = useTemplateRef<HTMLElement>('bar')
const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)

// The column it stands in, and its own height for the room it leaves.
const column = ref<{ left: number, width: number } | null>(null)
const height = ref(0)
const GAP = 16
const room = computed(() => (height.value ? height.value + 2 * GAP : 0))

// The one row's width, read on every change of the bar or its column (for
// that instant laid out as one row, then put back). Wider than the column
// allows, the bar stacks as on a phone: the count, Select all and ✕ on a
// line, the actions in equal columns under them (no rule left hanging at
// the end of a wrapped line). What it holds decides, not what it held.
const need = ref(0)
const widest = computed(() => (column.value ? Math.max(0, column.value.width - 48) : Number.POSITIVE_INFINITY))
const stacked = computed(() => phone.value || need.value > widest.value)
// Stacked, each column is at least as wide as its longest word. When they
// cannot all fit so, the widest label breaks its word inside its button,
// in what the whole ones leave; only when that is too little for three
// lines does the next widest break too (on a 320px phone, in Ukrainian). The
// mark is an attribute the application's Button never renders, so its own
// updates leave it alone.
const BREAK = 'data-ik-selection-break'

const place = computed(() => {
  if (!column.value) return undefined
  const view = typeof window === 'undefined' ? column.value.width : document.documentElement.clientWidth
  // A phone's bar spans the screen less 8px a side; a desktop's is as wide
  // as what it holds, centred in the column and at most the column less 24px
  // a side, all of that once it stacks.
  if (phone.value) return { left: '8px', width: `${Math.max(0, view - 16)}px` }
  const span = stacked.value ? { width: `${widest.value}px` } : { maxWidth: `${widest.value}px` }
  return { left: `${column.value.left + column.value.width / 2}px`, ...span, translate: '-50% 0' }
})

function measure() {
  const where = anchor.value
  if (where) {
    const rect = where.getBoundingClientRect()
    // A new value only for a new place: an update measures again (onUpdated).
    if (column.value?.left !== rect.left || column.value?.width !== rect.width) column.value = { left: rect.left, width: rect.width }
  }
  const own = bar.value
  if (own && !phone.value) {
    const [css, classes] = [own.style.cssText, own.className]
    own.classList.remove('ik-selection-bar--stacked')
    own.style.width = 'max-content'
    own.style.maxWidth = 'none'
    need.value = own.offsetWidth
    own.style.cssText = css
    own.className = classes
  }
  const actions = own?.querySelector<HTMLElement>('.ik-selection-bar__actions')
  if (own && actions) {
    const buttons = [...actions.querySelectorAll<HTMLElement>(':scope > .ik-button, :scope > .ik-action-menu > .ik-button')]
    for (const button of buttons) button.removeAttribute(BREAK)
    const over = () => actions.scrollWidth > actions.clientWidth + 1
    if (stacked.value && own.classList.contains('ik-selection-bar--stacked') && over()) {
      // Overflowing, each column is as wide as its longest word. Break the
      // widest, then the next, only until what the whole ones leave gives
      // each broken one a column its word fills in three lines at most.
      const style = getComputedStyle(actions)
      const room = actions.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        - (parseFloat(style.columnGap) || 0) * (buttons.length - 1)
      const widest = buttons.map(button => [button, button.getBoundingClientRect().width] as const).sort((a, b) => b[1] - a[1])
      // A broken label's own minimum falls to a letter: the grid's 1fr gives
      // the broken ones what the whole ones leave, shared equally.
      // The word wraps in the label: the button less its own padding; it
      // breaks between letters, so a line may end up to a letter short (1em).
      const top = getComputedStyle(widest[0][0])
      const pad = parseFloat(top.paddingLeft) + parseFloat(top.paddingRight)
      const letter = parseFloat(top.fontSize)
      let whole = widest.reduce((sum, [, width]) => sum + width, 0)
      for (const [index, [button, width]] of widest.entries()) {
        button.setAttribute(BREAK, '')
        whole -= width
        if ((room - whole) / (index + 1) >= (widest[0][1] - pad) / 3 + letter + pad) break
      }
    }
  }
  height.value = own?.offsetHeight ?? 0
}

let observer: ResizeObserver | null = null
let changes: MutationObserver | null = null
onMounted(() => {
  void nextTick(measure)
  window.addEventListener('resize', measure)
  // The kit's face loaded after the first measure: the words are another width.
  document.fonts?.addEventListener('loadingdone', measure)
  // An action or a word changed (an application's slot, a paged search's "8 loaded of 214").
  if (typeof MutationObserver !== 'undefined' && bar.value) {
    changes = new MutationObserver(measure)
    changes.observe(bar.value, { childList: true, subtree: true, characterData: true })
  }
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(measure)
  if (anchor.value) observer.observe(anchor.value)
  if (bar.value) observer.observe(bar.value)
})
onUpdated(measure)
onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
  document.fonts?.removeEventListener('loadingdone', measure)
  observer?.disconnect()
  changes?.disconnect()
})

// While it stands, a phone's floating PageAction in the same shell steps aside.
const unregister = inject(PAGE_SHELL, null)?.registerSelectionBar?.()
onScopeDispose(() => unregister?.())
</script>

<style>
.ik-selection-bar-room {
  flex: none;
  width: 100%;
  pointer-events: none;
}

/* Over a phone's tab bar while one is up (`--ik-app-tabs-height`, how far
   it reaches from the foot; AppScaffold `phoneTabs`), as the page's
   floating button is, so no tab is covered; else over the safe area. */
.ik-selection-bar {
  position: fixed;
  z-index: 40;
  bottom: calc(16px + var(--ik-app-tabs-height, env(safe-area-inset-bottom, 0px)));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  box-sizing: border-box;
  width: max-content;
  padding: 6px 6px 6px 16px;
  border: 1px solid rgba(255, 255, 255, .12);
  border-radius: 14px;
  background: var(--color-surface-raised, #1d1d20);
  box-shadow: 0 12px 36px rgba(0, 0, 0, .55), 0 2px 8px rgba(0, 0, 0, .35);
  color: var(--color-text);
  animation: ik-selection-bar-in .18s ease-out;
}

.ik-selection-bar:not(.ik-selection-bar--stacked) {
  flex-wrap: nowrap;
}

.ik-selection-bar:not(.ik-selection-bar--stacked) > * {
  flex: none;
}

@keyframes ik-selection-bar-in {
  from { opacity: 0; transform: translateY(12px); }
}

@media (prefers-reduced-motion: reduce) {
  .ik-selection-bar {
    animation: none;
  }
}

.ik-selection-bar__lead,
.ik-selection-bar__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
}

.ik-selection-bar__count {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  margin-right: 6px;
  color: var(--color-text-strong);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* A text and, invisibly in the same place, the widest it will be: "9999
   selected", Clear for Select all. The room is kept, so nothing moves. The
   room is generated content: not the element's text, nor its name. */
.ik-selection-bar__fit {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
}

.ik-selection-bar__fit::after {
  content: attr(data-reserve);
  content: attr(data-reserve) / "";
  height: 0;
  overflow: hidden;
  visibility: hidden;
  white-space: nowrap;
}

.ik-selection-bar__scope {
  color: var(--color-text-dim);
  font-size: 12px;
}

.ik-selection-bar__rule {
  flex: none;
  align-self: center;
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: rgba(255, 255, 255, .12);
}

/* The actions quiet: borderless, icon and word, filled under the pointer. */
.ik-selection-bar__actions .ik-button--soft {
  border-color: transparent;
  background: transparent;
}

@media (hover: hover) and (pointer: fine) {
  .ik-selection-bar__actions .ik-button--soft:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: transparent;
    background: rgba(255, 255, 255, .075);
  }

  .ik-selection-bar__actions .ik-button--soft.ik-button--danger:hover:not(:disabled, [aria-disabled="true"]) {
    border-color: transparent;
    background: color-mix(in srgb, var(--ik-button-danger) 13%, transparent);
  }
}

/* A destructive action is red at rest, set off by a rule before it. */
.ik-selection-bar__actions .ik-button--danger:not(:disabled, [aria-disabled="true"]) {
  color: var(--ik-button-danger);
}

.ik-selection-bar:not(.ik-selection-bar--stacked) .ik-selection-bar__actions > .ik-button--danger:not(.ik-button--danger + .ik-button--danger) {
  position: relative;
  margin-left: 9px;
}

.ik-selection-bar:not(.ik-selection-bar--stacked) .ik-selection-bar__actions > .ik-button--danger:not(.ik-button--danger + .ik-button--danger)::before {
  content: "";
  position: absolute;
  top: 50%;
  left: -6px;
  width: 1px;
  height: 18px;
  translate: 0 -50%;
  background: rgba(255, 255, 255, .12);
}

/* The focus ring in the bar at 70% of its colour (3:1 on the raised surface, not the page's 40%). */
.ik-selection-bar .ik-button:focus-visible {
  outline-color: color-mix(in srgb, var(--ik-button-focus) 80%, transparent);
}

/* Stacked (a phone, or a column too narrow for the one row): the count,
   Select all and ✕ on a line, the actions under them. */
.ik-selection-bar--stacked {
  gap: 2px;
  padding: 6px 6px 4px;
}

.ik-selection-bar--stacked .ik-selection-bar__lead {
  flex: 1 1 0;
  padding-left: 8px;
}

.ik-selection-bar--stacked .ik-selection-bar__count {
  flex-direction: column;
  align-items: flex-start;
  gap: 0;
  min-width: 0;
  line-height: 1.25;
}

.ik-selection-bar--stacked .ik-selection-bar__scope {
  font-size: 11px;
}

.ik-selection-bar--stacked .ik-selection-bar__rule {
  display: none;
}

/* The actions in equal columns under the count, each its icon over its word. */
.ik-selection-bar--stacked .ik-selection-bar__actions {
  order: 1;
  flex: 1 1 100%;
  display: grid;
  grid-auto-columns: minmax(min-content, 1fr);
  grid-auto-flow: column;
  align-items: stretch;
  gap: 6px;
  padding: 2px 2px 0;
}

.ik-selection-bar--stacked .ik-selection-bar__actions > .ik-action-menu {
  display: flex;
  min-width: 0;
}

.ik-selection-bar--stacked .ik-selection-bar__actions > .ik-button,
.ik-selection-bar--stacked .ik-selection-bar__actions > .ik-action-menu > .ik-button {
  flex-direction: column;
  justify-content: flex-start;
  gap: 3px;
  width: 100%;
  min-width: 0;
  height: auto;
  padding: 6px 1px;
  border-color: transparent;
  background: none;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.15;
  text-align: center;
  white-space: normal;
  text-wrap: balance;
}

/* A label whose word cannot fit whole beside the others: it breaks inside
   its button rather than run into the next, in the room the whole ones
   leave. */
.ik-selection-bar--stacked .ik-selection-bar__actions [data-ik-selection-break] .ik-button__label {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
</style>
