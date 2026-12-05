<template>
  <span ref="anchor" class="ik-page-action__anchor" hidden />
  <Button
    v-if="!isPhone"
    class="ik-page-action"
    v-bind="$attrs"
    variant="primary"
    :disabled="disabled"
    :loading="loading"
    :to="to"
    @click="emit('click', $event)"
  >
    <template v-if="$slots.icon" #icon><slot name="icon" /></template>
    {{ label }}
  </Button>
  <Teleport v-else-if="!shell?.selecting?.value" to="body">
    <Button
      class="ik-page-action ik-page-action--floating"
      :class="{ 'ik-page-action--folded': folded }"
      v-bind="$attrs"
      variant="primary"
      :disabled="disabled"
      :loading="loading"
      :to="to"
      :aria-label="label"
      :title="folded ? label : undefined"
      @click="emit('click', $event)"
    >
      <template v-if="$slots.icon" #icon><slot name="icon" /></template>
      {{ label }}
    </Button>
  </Teleport>
</template>

<script setup lang="ts">
// The page's one primary action ("Add thing", "New class", "Save changes"),
// in a `PageHeader`'s `#actions`. On a desktop a primary `Button` in the
// row; on a phone (767px and under) a floating button over the page
// instead: fixed at the right gutter, 14px above the bottom (and the safe
// area), 42px tall with a 12px radius and a shadow, teleported to the body
// so no scrolling pane clips it. Once the page has scrolled 96px it folds to
// its icon alone (a 42px square; its label is its name and its tooltip) and
// opens again at the top; without an `#icon` it keeps its label. One or the
// other is rendered, never both. A `PageShell` around it leaves 96px under
// the last row, so the row scrolls out from under the button. While a
// `SelectionBar` stands in the same shell the phone's button is not shown:
// the bar takes its place, and its actions are what can be done then. A `Modal` is
// a `<dialog>` on the top layer, so the button is under its backdrop and
// inert while one is open: the root's `floatingHidden` is not ported, nor
// `collapseAfter`. `compact` is the root's `floatingCompact`: the phone's
// button is folded to its icon from the start and stays so, for a page that
// scrolls inside a list of its own (a live stream in a fixed-height pane)
// rather than the page, whose scrolling it cannot see (ui-kit#223). The
// desktop's button keeps its label.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, onScopeDispose, ref, useSlots, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import Button from './Button.vue'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import { useMediaQuery } from '../composables/useMediaQuery'
import { PAGE_SHELL } from './pageShell'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The words on the button, and its name when it has folded to its icon. */
  label: string
  disabled?: boolean
  loading?: boolean
  /** A link to this route with the action's look; inert while `disabled` or `loading`. */
  to?: RouteLocationRaw
  /**
   * On a phone, folded to its icon from the start, however far the page has
   * scrolled (a page whose rows scroll in a pane of their own); needs an
   * `#icon`. The desktop's button keeps its label.
   */
  compact?: boolean
}>(), {
  disabled: false,
  loading: false,
  to: undefined,
  compact: false,
})
const emit = defineEmits<{ click: [event: MouseEvent] }>()
const slots = useSlots()

defineSlots<{
  /** A 16px glyph before the label; what the floating button folds to. */
  icon?(): unknown
}>()

/** How far the page has scrolled before the floating button folds to its icon. */
const FOLD_AFTER = 96

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const anchor = ref<HTMLElement | null>(null)
const scrolled = ref(false)
const folded = computed(() => (props.compact || scrolled.value) && !!slots.icon)

// The page scrolls in the window, or in a pane of the application's frame:
// the nearest ancestor that scrolls, found from where the action stands.
let scrollTarget: HTMLElement | Window | null = null

function scrollParent(from: HTMLElement | null): HTMLElement | Window {
  for (let element = from?.parentElement; element; element = element.parentElement) {
    if (element === document.body || element === document.documentElement) break
    const { overflowY } = getComputedStyle(element)
    if (overflowY === 'auto' || overflowY === 'scroll') return element
  }
  return window
}

function readScroll() {
  const top = scrollTarget instanceof HTMLElement ? scrollTarget.scrollTop : window.scrollY
  scrolled.value = top > FOLD_AFTER
}

function disconnect() {
  scrollTarget?.removeEventListener('scroll', readScroll)
  scrollTarget = null
}

function connect() {
  disconnect()
  if (!isPhone.value) {
    scrolled.value = false
    return
  }
  scrollTarget = scrollParent(anchor.value)
  scrollTarget.addEventListener('scroll', readScroll, { passive: true })
  readScroll()
}

// The frame may change which pane scrolls as the window is resized.
function onResize() {
  void nextTick(connect)
}

onMounted(() => {
  window.addEventListener('resize', onResize, { passive: true })
  void nextTick(connect)
})
watch(isPhone, () => { void nextTick(connect) })
onBeforeUnmount(() => {
  disconnect()
  window.removeEventListener('resize', onResize)
})

const shell = inject(PAGE_SHELL, null)
const unregister = shell?.registerFloatingAction()
onScopeDispose(() => unregister?.())
</script>

<style>
.ik-button.ik-page-action--floating {
  --ik-button-height: 42px;
  --ik-button-padding: 14px;
  --ik-button-radius: 12px;
  position: fixed;
  right: calc(var(--ik-page-gutter, 12px) + env(safe-area-inset-right, 0px));
  bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  z-index: 20;
  gap: 8px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, .38);
  /* A primary button is the brand at 12% over the surface it sits on; a
     floating one sits on whatever scrolls under it, so its surface is its
     own: the raised level, what floats over the page. Under the pointer and
     pressed it is the brand, opaque already. */
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 12%, var(--color-surface-raised));
  transition: padding .18s ease, gap .18s ease, border-color .15s, background-color .15s, color .15s, opacity .15s;
}

.ik-button.ik-page-action--floating:is(:disabled, [aria-disabled="true"]) {
  background: color-mix(in srgb, var(--color-text-disabled, #66666d) 10%, var(--color-surface-raised));
}

/* The label ends in "…" before the button reaches the left gutter. */
.ik-page-action--floating .ik-button__label {
  max-width: min(180px, calc(100vw - 84px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  transition: max-width .18s ease, opacity .14s ease;
}

.ik-button.ik-page-action--folded {
  width: var(--ik-button-height);
  padding: 0;
  gap: 0;
}

.ik-page-action--folded .ik-button__label {
  flex: 0 0 0;
  width: 0;
  max-width: 0;
  opacity: 0;
}
</style>
