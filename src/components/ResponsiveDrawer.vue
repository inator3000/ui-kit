<script setup lang="ts">
import { computed, shallowRef, useAttrs, useId, useSlots, useTemplateRef, watch } from 'vue'
import { NDrawer, NDrawerContent } from 'naive-ui'
import { useDiscardGuard, type DiscardPrompt } from '../composables/useDiscardGuard'
import { useKeyboardInset } from '../composables/useKeyboardInset'
import { useMediaQuery } from '../composables/useMediaQuery'
import { useSwipeToClose } from '../composables/useSwipeToClose'
import { INATOR_MOBILE_BREAKPOINT } from '../constants'

export type ResponsiveDrawerPlacement = 'auto' | 'left' | 'right' | 'top' | 'bottom'
export type ResponsiveDrawerHeightPreset = 'content' | 'viewport'
export type ResponsiveDrawerBodyMode = 'scroll' | 'fill'
export type ResponsiveDrawerClosePlacement = 'header' | 'overlay'

const props = withDefaults(defineProps<{
  title?: string
  subtitle?: string
  placement?: ResponsiveDrawerPlacement
  width?: number | string
  height?: number | string
  heightPreset?: ResponsiveDrawerHeightPreset
  closable?: boolean
  maskClosable?: boolean
  swipeToClose?: boolean
  headerless?: boolean
  fullViewport?: boolean
  bodyMode?: ResponsiveDrawerBodyMode
  closePlacement?: ResponsiveDrawerClosePlacement
  /**
   * The form holds unsaved changes: Escape, a click on the mask, the close
   * button, a swipe down and `requestClose` (the Cancel button) ask
   * "Discard changes?" first, and closing is up to the answer.
   */
  dirty?: boolean
  /** The words of that question (title, content, confirm and cancel labels). */
  discardPrompt?: DiscardPrompt
  /** While open and dirty, a reload or leaving the page asks the browser first. */
  warnOnUnload?: boolean
}>(), {
  title: '',
  subtitle: '',
  placement: 'auto',
  width: 560,
  height: undefined,
  heightPreset: 'content',
  closable: true,
  maskClosable: true,
  swipeToClose: true,
  headerless: false,
  fullViewport: false,
  bodyMode: 'scroll',
  closePlacement: 'header',
  dirty: false,
  discardPrompt: undefined,
  warnOnUnload: true,
})

const show = defineModel<boolean>({ default: false })
// Declared so an application's listener runs after the kit's focus instead
// of falling through to NDrawer next to it.
const emit = defineEmits<{ 'after-enter': [] }>()
const isMobile = useMediaQuery(`(max-width: ${INATOR_MOBILE_BREAKPOINT}px)`)
const resolvedPlacement = computed(() => props.placement === 'auto'
  ? (isMobile.value ? 'bottom' : 'right')
  : props.placement)
const resolvedHeight = computed(() => {
  if (props.height !== undefined) return props.height
  if (!['top', 'bottom'].includes(resolvedPlacement.value)) return undefined
  if (props.fullViewport) return '100dvh'
  return props.heightPreset === 'viewport' ? 'min(82dvh, 760px)' : 'auto'
})
const bottomSwipeEnabled = computed(() => props.swipeToClose && resolvedPlacement.value === 'bottom')

const discard = useDiscardGuard({
  dirty: () => props.dirty,
  active: () => show.value,
  prompt: () => props.discardPrompt,
  warnOnUnload: () => props.warnOnUnload,
})

/**
 * Closes the drawer the way Escape does; with unsaved changes only once the
 * user chose to discard them. Resolves whether it closed. The default and
 * footer slots get it as `requestClose`, for Cancel.
 */
function requestClose(): Promise<boolean> {
  if (!show.value) return Promise.resolve(false)
  if (!discard.guarding()) {
    show.value = false
    return Promise.resolve(true)
  }
  return discard.confirmDiscard().then((discarded) => {
    if (!discarded || !show.value) return false
    show.value = false
    return true
  })
}

defineExpose({ requestClose })

function onUpdateShow(value: boolean) {
  if (value) show.value = true
  else void requestClose()
}

const swipe = useSwipeToClose(() => bottomSwipeEnabled.value, () => {
  void requestClose().then((closed) => {
    if (!closed) swipe.reset()
  })
})

watch(show, (visible) => {
  if (visible) swipe.reset()
})

// A bottom sheet stays above the on-screen keyboard.
const drawerElement = shallowRef<HTMLElement | null>(null)
const headerElement = useTemplateRef<HTMLElement>('header')
watch(headerElement, (element) => {
  drawerElement.value = element?.closest<HTMLElement>('.n-drawer') ?? null
})
useKeyboardInset(drawerElement, computed(() => show.value && resolvedPlacement.value === 'bottom'))

// naive-ui's focus trap can activate before the drawer's content exists and
// then parks focus on its own sentinel outside the dialog. Once the drawer
// is in, move focus to its first control unless something inside has it.
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
function focusInside() {
  const element = drawerElement.value
  if (element && !element.contains(document.activeElement)) {
    element.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true })
  }
}

function onAfterEnter() {
  focusInside()
  emit('after-enter')
}

// The dialog is announced by its title unless the application names it.
const attrs = useAttrs()
const slots = useSlots()
const titleId = useId()
const labelledBy = computed(() => {
  if (attrs['aria-label'] || attrs['aria-labelledby'] || slots.header || !props.title) return undefined
  return titleId
})
</script>

<template>
  <n-drawer
    :show="show"
    :placement="resolvedPlacement"
    :width="width"
    :height="resolvedHeight"
    :mask-closable="maskClosable"
    :aria-labelledby="labelledBy"
    @update:show="onUpdateShow"
    @after-enter="onAfterEnter"
    class="inator-responsive-drawer"
    :class="[
      `inator-responsive-drawer--${resolvedPlacement}`,
      {
        'inator-responsive-drawer--has-footer': Boolean($slots.footer),
        'inator-responsive-drawer--content-height': resolvedHeight === 'auto',
        'inator-responsive-drawer--headerless': headerless,
        'inator-responsive-drawer--full-viewport': fullViewport,
        'inator-responsive-drawer--body-fill': bodyMode === 'fill',
        'inator-responsive-drawer--close-overlay': closePlacement === 'overlay',
      },
    ]"
  >
    <n-drawer-content
      :closable="closable"
      :native-scrollbar="false"
      body-class="inator-responsive-drawer__scroll"
    >
      <template #header>
        <div
          ref="header"
          class="inator-responsive-drawer__header"
          @pointerdown="swipe.handlers.onPointerdown"
          @pointermove="swipe.handlers.onPointermove"
          @pointerup="swipe.handlers.onPointerup"
          @pointercancel="swipe.handlers.onPointercancel"
          @touchstart.passive="swipe.handlers.onTouchstart"
          @touchmove.passive="swipe.handlers.onTouchmove"
          @touchend="swipe.handlers.onTouchend"
          @touchcancel="swipe.handlers.onTouchcancel"
        >
          <span
            v-if="bottomSwipeEnabled"
            class="inator-responsive-drawer__handle"
            aria-hidden="true"
          />
          <slot name="header" :title="title" :subtitle="subtitle">
            <div class="inator-responsive-drawer__heading">
              <strong v-if="title" :id="titleId">{{ title }}</strong>
              <div v-if="subtitle || $slots.subtitle" class="inator-responsive-drawer__subtitle">
                <slot name="subtitle" :subtitle="subtitle">{{ subtitle }}</slot>
              </div>
            </div>
          </slot>
        </div>
      </template>

      <div class="inator-responsive-drawer__body">
        <slot :request-close="requestClose" />
      </div>

      <template v-if="$slots.footer" #footer>
        <div class="inator-responsive-drawer__footer">
          <slot name="footer" :request-close="requestClose" />
        </div>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>

<style>
.inator-responsive-drawer {
  --inator-responsive-drawer-header-top: 19px;
  border-color: var(--color-border);
  background: var(--color-surface-raised);
  color: var(--color-text-strong);
  box-shadow: 0 24px 70px rgba(0, 0, 0, .5);
}

.inator-responsive-drawer--bottom {
  max-height: min(82vh, 760px);
  max-height: min(82dvh, 760px, calc(var(--inator-visual-viewport-height, 100dvh) - 12px));
  overflow: hidden;
  border-radius: var(--inator-page-card-radius) var(--inator-page-card-radius) 0 0;
}

/* naive-ui pads its drawer header, body and footer (24px a side) under
   the kit's own padding, and its selectors outrank the kit's. As a bottom
   sheet the drawer uses the kit's padding only, like the other sheets. */
.inator-responsive-drawer--bottom.n-drawer {
  --n-header-padding: 0;
  --n-body-padding: 0;
  --n-footer-padding: 0;
}

/* The line above the sheet's footer (base.css --inator-sheet-divider). It
   ties naive's own footer rule and wins by coming later in the page. */
.inator-responsive-drawer.inator-responsive-drawer--bottom .n-drawer-footer {
  border-top-color: var(--inator-sheet-divider);
}

/* The close button sits on the first line of the title, even when the
   title wraps (a custom header): the header's top padding plus half the
   difference between the title's line and the 18px glyph. Naive draws the
   button `position: relative`, so it takes no `top` offset here. */
.inator-responsive-drawer:not(.inator-responsive-drawer--headerless):not(.inator-responsive-drawer--close-overlay).n-drawer .n-drawer-content .n-drawer-header .n-drawer-header__close {
  align-self: flex-start;
  top: 0;
  margin-top: calc(var(--inator-responsive-drawer-header-top) + (1.25 * var(--inator-font-heading) - 18px) / 2);
}

/* Sized by its content: the body grows with it and scrolls past the cap.
   Such a drawer has a max-height and no height, so naive's `height: 100%`
   on the wrappers between the drawer and the body's scroll container never
   resolves: they grew with the content and the drawer cut them off, header
   and body in view but nothing to scroll (1.7.0). Each of them is a
   shrinking flex column instead, so the cap reaches the scroll container. */
.inator-responsive-drawer--content-height.n-drawer,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-content-wrapper,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-content .n-drawer-body {
  display: flex;
  flex-direction: column;
}

.inator-responsive-drawer--content-height.n-drawer .n-drawer-content-wrapper,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-content,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-content .n-drawer-body,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-body > .n-scrollbar-container {
  flex: 0 1 auto;
  height: auto;
  min-height: 0;
}

.inator-responsive-drawer--content-height.n-drawer .n-drawer-content-wrapper {
  overflow: hidden;
}

.inator-responsive-drawer--content-height.n-drawer .n-drawer-header,
.inator-responsive-drawer--content-height.n-drawer .n-drawer-footer {
  flex: none;
}

/* The darker, lightly blurred scrim of every sheet (base.css). */
.n-drawer-container:has(.inator-responsive-drawer--bottom) .n-drawer-mask {
  background-color: var(--inator-sheet-scrim);
  -webkit-backdrop-filter: var(--inator-sheet-scrim-blur);
  backdrop-filter: var(--inator-sheet-scrim-blur);
}

/* Above the on-screen keyboard (useKeyboardInset). */
.inator-responsive-drawer--bottom.n-drawer--bottom-placement:not(.inator-responsive-drawer--full-viewport) {
  bottom: var(--inator-keyboard-inset, 0px);
}

.inator-responsive-drawer--top {
  max-height: min(82vh, 760px);
  max-height: min(82dvh, 760px);
  overflow: hidden;
  border-radius: 0 0 var(--inator-page-card-radius) var(--inator-page-card-radius);
}

.inator-responsive-drawer--full-viewport.inator-responsive-drawer--bottom,
.inator-responsive-drawer--full-viewport.inator-responsive-drawer--top {
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  max-height: none;
  border-radius: 0;
}

.inator-responsive-drawer .n-drawer-content {
  background: var(--color-surface-raised);
}

.inator-responsive-drawer .n-drawer-header {
  padding: 0;
  border-bottom: 1px solid var(--color-divider);
}

.inator-responsive-drawer .n-drawer-header__main {
  min-width: 0;
  width: 100%;
}

.inator-responsive-drawer .n-drawer-header__close {
  top: 18px;
  right: max(18px, env(safe-area-inset-right, 0px));
}

.inator-responsive-drawer__header {
  position: relative;
  min-width: 0;
  padding: var(--inator-responsive-drawer-header-top) 56px 16px 20px;
}

.inator-responsive-drawer--bottom {
  --inator-responsive-drawer-header-top: 24px;
}

.inator-responsive-drawer--bottom .inator-responsive-drawer__header {
  touch-action: pan-x;
}

.inator-responsive-drawer__handle {
  position: absolute;
  top: 8px;
  left: 50%;
  width: 38px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted) 58%, transparent);
  transform: translateX(-50%);
}

.inator-responsive-drawer__heading {
  display: grid;
  min-width: 0;
  gap: 4px;
}

.inator-responsive-drawer.inator-responsive-drawer--headerless.n-drawer .n-drawer-content .n-drawer-header {
  position: relative;
  z-index: 2;
  box-sizing: border-box;
  flex: 0 0 0;
  height: 0;
  min-height: 0;
  padding: 0;
  border-bottom: 0;
  overflow: visible;
}

.inator-responsive-drawer.inator-responsive-drawer--headerless .inator-responsive-drawer__header {
  height: 0;
  min-height: 0;
  padding: 0;
}

.inator-responsive-drawer.inator-responsive-drawer--headerless .inator-responsive-drawer__heading {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  border: 0;
  margin: -1px;
  clip: rect(0, 0, 0, 0);
  overflow: hidden;
  white-space: nowrap;
}

.inator-responsive-drawer.inator-responsive-drawer--close-overlay.n-drawer .n-drawer-content .n-drawer-header .n-drawer-header__close {
  position: absolute;
  z-index: 2;
  top: var(--inator-responsive-drawer-close-top, 36px);
  right: max(16px, env(safe-area-inset-right, 0px));
}

.inator-responsive-drawer__heading strong {
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: var(--inator-font-heading);
  font-weight: 800;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-responsive-drawer__subtitle {
  overflow: hidden;
  color: var(--color-text-muted);
  font-size: var(--inator-font-body);
  font-weight: 500;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-responsive-drawer__scroll {
  min-height: 0;
}

.inator-responsive-drawer--body-fill .n-drawer-body-content-wrapper {
  height: 100%;
  min-height: 100%;
}

.inator-responsive-drawer--body-fill .inator-responsive-drawer__body {
  display: flex;
  height: 100%;
  min-height: 100%;
}

.inator-responsive-drawer__body {
  padding: 18px 20px max(20px, env(safe-area-inset-bottom, 0px));
}

.inator-responsive-drawer--has-footer .inator-responsive-drawer__body {
  padding-bottom: 20px;
}

.inator-responsive-drawer .n-drawer-footer {
  padding: 0;
  border-top: 1px solid var(--color-divider);
}

.inator-responsive-drawer__footer {
  width: 100%;
  padding: 14px 20px max(14px, env(safe-area-inset-bottom, 0px));
}

@media (max-width: 767px) {
  .inator-responsive-drawer .n-drawer-header__close {
    top: 16px;
    right: max(16px, env(safe-area-inset-right, 0px));
  }

  .inator-responsive-drawer {
    --inator-responsive-drawer-header-top: 17px;
  }

  .inator-responsive-drawer--bottom {
    --inator-responsive-drawer-header-top: 23px;
  }

  .inator-responsive-drawer__header {
    padding: var(--inator-responsive-drawer-header-top) 52px 14px 16px;
  }

  .inator-responsive-drawer.inator-responsive-drawer--headerless.inator-responsive-drawer--full-viewport.n-drawer .n-drawer-content .n-drawer-header {
    flex-basis: env(safe-area-inset-top, 0px);
    height: env(safe-area-inset-top, 0px);
  }

  .inator-responsive-drawer.inator-responsive-drawer--headerless.inator-responsive-drawer--full-viewport.inator-responsive-drawer--close-overlay.n-drawer .n-drawer-content .n-drawer-header .n-drawer-header__close {
    top: calc(var(--inator-responsive-drawer-close-top, 34px) + env(safe-area-inset-top, 0px));
  }

  .inator-responsive-drawer__body {
    padding: 16px 16px max(16px, env(safe-area-inset-bottom, 0px));
  }

  .inator-responsive-drawer--has-footer .inator-responsive-drawer__body {
    padding-bottom: 16px;
  }

  .inator-responsive-drawer__footer {
    padding: 12px 16px max(12px, env(safe-area-inset-bottom, 0px));
  }
}
</style>
