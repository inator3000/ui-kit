<script setup lang="ts">
// A tooltip that a touch screen can open too. naive's NTooltip opens on
// hover only, so on a phone or a touch tablet its content is out of reach
// (or flashes on a tap). Here, where the pointer can hover, hovering opens
// it; where it cannot (`hover: none`), a tap on the trigger opens and closes
// it, and a tap elsewhere closes it. Keyboard focus that shows a focus ring
// opens it, Enter or Space toggles it, Escape closes it.
import { ref, useId } from 'vue'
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

function onFocus(event: FocusEvent) {
  if ((event.target as HTMLElement).matches(':focus-visible')) open.value = true
}

// A tap toggles; so do Enter and Space (a click with no pointer behind it),
// which on a hover device is the way back after Escape closed it.
function onClick(event: MouseEvent) {
  if (!hoverable.value || event.detail === 0) open.value = !open.value
}

// The tip is teleported, so a tap on the trigger counts as "outside" too:
// that one is onClick's.
function onClickOutside(event: MouseEvent) {
  if (button.value?.contains(event.target as Node)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value) return
  // Escape closes the tip only, not a dialog the trigger sits in.
  event.stopPropagation()
  open.value = false
}
</script>

<template>
  <n-tooltip
    trigger="manual"
    :show="open"
    :placement="placement"
    :width="width"
    @clickoutside="onClickOutside"
  >
    <template #trigger>
      <button
        ref="button"
        v-bind="$attrs"
        type="button"
        class="inator-info-tip"
        :aria-expanded="open ? 'true' : 'false'"
        :aria-describedby="open ? tipId : undefined"
        @mouseenter="hoverable && (open = true)"
        @mouseleave="hoverable && (open = false)"
        @focus="onFocus"
        @blur="open = false"
        @click="onClick"
        @keydown="onKeydown"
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
