<template>
  <div ref="anchor" class="ik-selection-bar-room" :style="{ height: `${room}px` }" />
  <Teleport to="body">
    <div
      ref="bar"
      class="ik-selection-bar"
      role="toolbar"
      :aria-label="label"
      :style="place"
    >
      <div class="ik-selection-bar__lead">
        <span class="ik-selection-bar__count" aria-live="polite">
          <strong>{{ countText(count) }}</strong>
          <span v-if="loadedOf" class="ik-selection-bar__scope">{{ loadedOf }}</span>
        </span>
        <Button v-if="pickAllShown" size="small" variant="quiet" :disabled="busy" @click="emit('pickAll', !allPicked)">
          {{ allPicked ? clearLabel : loadedOf ? selectAllLoadedLabel : selectAllLabel }}
        </Button>
        <Button size="small" variant="quiet" class="ik-selection-bar__done" :disabled="busy" @click="emit('done')">{{ doneLabel }}</Button>
      </div>
      <div v-if="slots.actions" class="ik-selection-bar__actions">
        <slot name="actions" />
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
// The bar of a list while rows are picked: how many ("3 selected", and
// "8 loaded of 214" under a paged search, `loadedOf` from
// `useRowSelection`), Select all / Clear, Done, and what can be done to
// them all at once (`#actions`: small Buttons and ActionMenus).
//
// A surface of its own over the page, never part of it: the kit's raised
// surface with a frame, a 14px radius and a deep shadow, inset from the
// page column's edges (24px, at most 760px wide and centred in the column
// on a desktop; 8px from the screen's edges on a phone), so it is never as
// wide as the card under it. Fixed to the bottom of the window, 16px above
// it and the safe area, whatever the page's length: a short list does not
// pull it up to its last row. It is rendered on the body (no transform of
// the page moves it) and lines up with where it is placed in the page, the
// column it stands in (a sidebar keeps its place); there it leaves room as
// tall as itself, so the last rows scroll out from under it.
//
// On a phone the count, Select all and Done share a line and the actions
// fill the one under it in equal columns, each its icon over its word. In a
// PageShell, the phone's floating PageAction steps aside while it stands:
// the bar takes its place at the bottom, and its actions are what can be
// done while rows are picked.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, onScopeDispose, ref, useSlots, useTemplateRef } from 'vue'
import { useMediaQuery } from '../composables/useMediaQuery'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import Button from './Button.vue'
import { PAGE_SHELL } from './pageShell'

const props = withDefaults(defineProps<{
  /** How many rows are picked. */
  count: number
  /** Every row that can be picked is (Select all turns to Clear). */
  allPicked?: boolean
  /** "8 loaded of 214" while the search finds more than is loaded (`useRowSelection`'s `loadedOf`). */
  loadedOf?: string
  /** An action runs: Select all and Done wait for it. */
  busy?: boolean
  /** The toolbar's name: "Selected things". */
  label?: string
  /** The bar's Select all / Clear; `false` leaves it out. */
  pickAll?: boolean
  countText?: (count: number) => string
  selectAllLabel?: string
  selectAllLoadedLabel?: string
  clearLabel?: string
  doneLabel?: string
}>(), {
  allPicked: false,
  loadedOf: '',
  busy: false,
  label: 'Selection',
  pickAll: true,
  countText: (count: number) => `${count} selected`,
  selectAllLabel: 'Select all',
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
const anchor = useTemplateRef<HTMLElement>('anchor')
const bar = useTemplateRef<HTMLElement>('bar')
const phone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)

// The column it stands in, and its own height for the room it leaves.
const column = ref<{ left: number, width: number } | null>(null)
const height = ref(0)
const GAP = 16
const room = computed(() => (height.value ? height.value + 2 * GAP : 0))

const place = computed(() => {
  if (!column.value) return undefined
  const inset = phone.value ? 8 : 24
  const max = phone.value ? Number.POSITIVE_INFINITY : 760
  const view = typeof window === 'undefined' ? column.value.width : document.documentElement.clientWidth
  // A phone's bar spans the screen less its margins; a desktop's the column.
  const left = phone.value ? 0 : column.value.left
  const span = phone.value ? view : column.value.width
  const width = Math.max(0, Math.min(max, span - 2 * inset))
  return { left: `${left + (span - width) / 2}px`, width: `${width}px` }
})

function measure() {
  const where = anchor.value
  if (where) {
    const rect = where.getBoundingClientRect()
    column.value = { left: rect.left, width: rect.width }
  }
  height.value = bar.value?.offsetHeight ?? 0
}

let observer: ResizeObserver | null = null
onMounted(() => {
  void nextTick(measure)
  window.addEventListener('resize', measure)
  if (typeof ResizeObserver === 'undefined') return
  observer = new ResizeObserver(measure)
  if (anchor.value) observer.observe(anchor.value)
  if (bar.value) observer.observe(bar.value)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
  observer?.disconnect()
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

.ik-selection-bar {
  position: fixed;
  z-index: 40;
  bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  box-sizing: border-box;
  padding: 8px 10px 8px 16px;
  border: 1px solid rgba(255, 255, 255, .12);
  border-radius: 14px;
  background: var(--color-surface-raised, #1d1d20);
  box-shadow: 0 12px 36px rgba(0, 0, 0, .55), 0 2px 8px rgba(0, 0, 0, .35);
  color: var(--color-text);
  animation: ik-selection-bar-in .18s ease-out;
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
  gap: 6px;
  min-width: 0;
}

.ik-selection-bar__count {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  margin-right: 4px;
  color: var(--color-text-strong);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ik-selection-bar__scope {
  color: var(--color-text-dim);
  font-size: 12px;
}

@media (max-width: 767px) {
  .ik-selection-bar {
    gap: 2px;
    padding: 6px 6px 4px;
  }

  .ik-selection-bar__lead {
    flex: 1 1 100%;
    padding-left: 8px;
  }

  .ik-selection-bar__count {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
    min-width: 0;
    line-height: 1.25;
  }

  .ik-selection-bar__scope {
    font-size: 11px;
  }

  .ik-selection-bar__done {
    margin-left: auto;
  }

  /* The actions in equal columns, each its icon over its word. */
  .ik-selection-bar__actions {
    flex: 1 1 100%;
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 2px;
  }

  .ik-selection-bar__actions > .ik-action-menu {
    display: flex;
    min-width: 0;
  }

  .ik-selection-bar__actions > .ik-button,
  .ik-selection-bar__actions > .ik-action-menu > .ik-button {
    flex-direction: column;
    gap: 3px;
    width: 100%;
    min-width: 0;
    height: auto;
    padding: 6px 2px;
    border-color: transparent;
    background: none;
    font-size: 11.5px;
  }
}
</style>
