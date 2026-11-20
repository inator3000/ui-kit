<template>
  <div class="ik-text-tabs" role="tablist" :aria-label="ariaLabel">
    <button
      v-for="(tab, index) in tabs"
      :key="String(tab.value)"
      type="button"
      role="tab"
      class="ik-text-tabs__tab"
      :class="{ 'ik-text-tabs__tab--active': tab.value === modelValue }"
      :disabled="tab.disabled"
      :aria-selected="tab.value === modelValue"
      :aria-controls="panelId"
      :aria-label="tab.count !== undefined ? `${tab.label}, ${tab.count}` : undefined"
      :tabindex="tabIndex(tab, index)"
      :data-tab-index="index"
      @click="select(tab)"
      @keydown="onKeydown($event, index)"
    >
      <span class="ik-text-tabs__label">{{ tab.label }}</span><span v-if="drawn(tab)" class="ik-text-tabs__count" aria-hidden="true">{{ tab.count }}</span>
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string | number">
// A few views of one card or section as light text tabs ("Scheduled  History 2"):
// no box, the open one in the strong text colour on a 2px brand underline,
// the others muted. A tab's `count` follows its label 5px after it, smaller,
// dimmer, in tabular figures; `hideZero` leaves a 0 undrawn (an empty tab
// shows only its word). A tablist: ←, →, Home and End open the previous,
// next, first and last tab (wrapping, past disabled ones) and move the focus
// there; Tab reaches the open one; `aria-controls` is `panelId`. A tab is
// 32px tall, its target 40px (4px above and below the line, without moving
// the layout); wrapped rows stand 8px apart so the targets do not overlap,
// and what follows the tablist wants that 4px free too (a card's rows start
// half a step below). For a dashboard's pages use `PageTabs`; for a choice that
// filters a list, `SegmentedPicker`.
import { nextTick } from 'vue'
import type { TextTab } from './textTabs'

const props = withDefaults(defineProps<{
  modelValue: T
  tabs: readonly TextTab<T>[]
  ariaLabel?: string
  /** The id of the panel the tabs show (`aria-controls`). */
  panelId?: string
  /** A tab whose `count` is 0 shows no count. */
  hideZero?: boolean
}>(), {
  ariaLabel: 'Tabs',
  panelId: undefined,
  hideZero: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const drawn = (tab: TextTab<T>) => tab.count !== undefined && !(props.hideZero && tab.count === 0)

function select(tab: TextTab<T>) {
  if (tab.value === props.modelValue) return
  emit('update:modelValue', tab.value)
}

function tabIndex(tab: TextTab<T>, index: number) {
  if (tab.disabled) return -1
  if (tab.value === props.modelValue) return 0
  if (props.tabs.some(item => item.value === props.modelValue && !item.disabled)) return -1
  return props.tabs.findIndex(item => !item.disabled) === index ? 0 : -1
}

function onKeydown(event: KeyboardEvent, index: number) {
  // Alt+← / Alt+→ are the browser's Back and Forward, Ctrl/Cmd+Home and End the page's.
  if (event.altKey || event.ctrlKey || event.metaKey) return
  let direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  let from = index
  if (event.key === 'Home') { from = -1; direction = 1 }
  else if (event.key === 'End') { from = props.tabs.length; direction = -1 }
  else if (!direction) return
  event.preventDefault()
  const list = (event.currentTarget as HTMLElement | null)?.parentElement
  for (let offset = 1; offset <= props.tabs.length; offset += 1) {
    const candidate = (from + direction * offset + props.tabs.length * 2) % props.tabs.length
    const tab = props.tabs[candidate]
    if (tab && !tab.disabled) {
      select(tab)
      void nextTick(() => list?.querySelector<HTMLElement>(`[data-tab-index="${candidate}"]`)?.focus())
      return
    }
  }
}
</script>

<style>
.ik-text-tabs {
  display: flex;
  flex-wrap: wrap;
  /* Wrapped rows twice the 4px the targets reach past a tab: no overlap. */
  gap: 8px 18px;
  min-width: 0;
}

.ik-text-tabs__tab {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  min-height: 32px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: none;
  color: var(--color-text-muted, #a1a1aa);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  line-height: 32px;
  white-space: nowrap;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

/* The target: 4px above and below the line, half the gap on each side. */
.ik-text-tabs__tab::before {
  position: absolute;
  inset: -4px -9px;
  content: '';
}

.ik-text-tabs__tab::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 2px;
  border-radius: 2px;
  background: transparent;
  content: '';
}

.ik-text-tabs__tab:hover:not(:disabled),
.ik-text-tabs__tab--active {
  color: var(--color-text-strong, #f4f4f5);
}

.ik-text-tabs__tab--active::after {
  background: var(--color-brand, #f5a524);
}

.ik-text-tabs__tab:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, #f5a524) 62%, transparent);
  outline-offset: 2px;
  border-radius: 4px;
}

.ik-text-tabs__tab:disabled {
  opacity: .45;
  cursor: default;
}

.ik-text-tabs__label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ik-text-tabs__count {
  color: var(--color-text-dim, #90909a);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
</style>
