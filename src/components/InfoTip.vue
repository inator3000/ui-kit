<script setup lang="ts">
// A tooltip that a touch screen can open too. naive's NTooltip opens on
// hover only, so on a phone or a touch tablet its content is out of reach
// (or flashes on a tap). Here, where the pointer can hover, hovering the
// trigger or the tip keeps it open (WCAG 1.4.13: the pointer can move onto
// it); where it cannot (`hover: none`), a tap on the trigger opens and closes
// it, and a tap elsewhere closes it. Keyboard focus that shows a focus ring
// opens it, Enter or Space toggles it, Escape closes it.
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import { NTooltip } from 'naive-ui'
import type { PopoverPlacement } from 'naive-ui'
import { useMediaQuery } from '../composables/useMediaQuery'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  placement?: PopoverPlacement
  /** The tip's width in px, or `trigger` for the trigger's width; naive's own width when unset. */
  width?: number | 'trigger'
}>(), {
  placement: 'bottom-start',
  width: undefined,
})

defineSlots<{
  /** What is shown in the page: text, a chip, an icon with a label. */
  trigger(): unknown
  /** The tip. */
  default(): unknown
}>()

const hoverable = useMediaQuery('(hover: hover)')
const open = ref(false)
const button = ref<HTMLButtonElement | null>(null)
const tipId = useId()

// Leaving the trigger for the tip crosses the gap between them: the tip
// closes only once the pointer has been on neither for a moment.
const HOVER_GRACE_MS = 150
let closeTimer: ReturnType<typeof setTimeout> | undefined
// A tip the keyboard opened stays until Escape, a blur or a toggle: the
// pointer leaving does not close it. One the pointer opened follows it.
let openedFromKeyboard = false

function close() {
  clearTimeout(closeTimer)
  open.value = false
}

function onHoverEnter() {
  if (!hoverable.value) return
  clearTimeout(closeTimer)
  if (!open.value) openedFromKeyboard = false
  open.value = true
}

function onHoverLeave() {
  if (!hoverable.value) return
  if (open.value && openedFromKeyboard) return
  clearTimeout(closeTimer)
  closeTimer = setTimeout(close, HOVER_GRACE_MS)
}

// The tip's own body: hovering it keeps the tip; it opens from the trigger only.
function onTipEnter() {
  if (open.value) onHoverEnter()
}

// Escape closes an open tip wherever focus is (a tip opened by hover too),
// and only the tip: listening in the capture phase, it answers before a
// dialog around the trigger would.
function onEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.stopPropagation()
  close()
}

watch(open, (shown) => {
  if (shown) document.addEventListener('keydown', onEscape, true)
  else document.removeEventListener('keydown', onEscape, true)
})

onBeforeUnmount(() => {
  clearTimeout(closeTimer)
  document.removeEventListener('keydown', onEscape, true)
})

function onFocus(event: FocusEvent) {
  if (!(event.target as HTMLElement).matches(':focus-visible')) return
  // The keyboard holds it now, whoever opened it.
  openedFromKeyboard = true
  open.value = true
}

// A tap toggles; so do Enter and Space (a click with no pointer behind it),
// which on a hover device is the way back after Escape closed it.
function onClick(event: MouseEvent) {
  if (!hoverable.value || event.detail === 0) {
    clearTimeout(closeTimer)
    if (!open.value) openedFromKeyboard = event.detail === 0
    open.value = !open.value
  }
}

// The tip is teleported, so a tap on the trigger counts as "outside" too:
// that one is onClick's.
function onClickOutside(event: MouseEvent) {
  if (button.value?.contains(event.target as Node)) return
  close()
}

</script>

<template>
  <n-tooltip
    trigger="manual"
    :show="open"
    :placement="placement"
    :width="width"
    @clickoutside="onClickOutside"
    @mouseenter="onTipEnter"
    @mouseleave="onHoverLeave"
  >
    <template #trigger>
      <button
        ref="button"
        v-bind="$attrs"
        type="button"
        class="inator-info-tip"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-describedby="open ? tipId : undefined"
        @mouseenter="onHoverEnter"
        @mouseleave="onHoverLeave"
        @focus="onFocus"
        @blur="close"
        @click="onClick"
      >
        <slot name="trigger" />
      </button>
    </template>
    <div :id="tipId" role="tooltip" class="inator-info-tip__content">
      <slot />
    </div>
  </n-tooltip>
</template>

<style>
/* The trigger looks like what it holds: no button chrome of its own. */
.inator-info-tip {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
  text-align: inherit;
}
.inator-info-tip:focus-visible {
  border-radius: 6px;
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 55%, transparent);
  outline-offset: 2px;
}
</style>
