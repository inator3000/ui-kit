<template>
  <span ref="host" class="ik-filter-toolbar__filters ik-filter-button" @focusout="onFocusout">
    <Button
      ref="trigger"
      class="ik-filter-toolbar__button"
      :class="{ 'ik-filter-toolbar__button--icon': iconButton }"
      :size="size"
      :variant="iconButton ? 'quiet' : undefined"
      :icon-only="iconButton"
      :aria-label="iconButton ? iconName : undefined"
      :title="iconButton ? iconName : undefined"
      :aria-haspopup="sheet ? 'dialog' : undefined"
      :aria-expanded="show"
      :aria-controls="sheet ? undefined : panelId"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <template #icon>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12l-4.5 5.5V13l-3-1.5V8.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
        <span v-if="iconButton && activeCount > 0" class="ik-count-badge ik-count-badge--corner ik-filter-toolbar__count ik-filter-toolbar__count--badge">{{ activeCount }}</span>
      </template>
      {{ label }}
      <span v-if="activeCount > 0" class="ik-count-badge ik-filter-toolbar__count">{{ activeCount }}</span>
    </Button>
    <div
      v-if="!sheet"
      :id="panelId"
      ref="popover"
      class="ik-filter-toolbar__panel"
      popover="manual"
      role="group"
      tabindex="-1"
      :aria-label="label"
      @keydown="onPanelKeydown"
    >
      <div ref="fields" class="ik-filter-toolbar__fields">
        <slot />
      </div>
      <Button class="ik-filter-toolbar__reset" size="small" :disabled="activeCount <= 0" @click="reset">{{ resetLabel }}</Button>
    </div>
    <Modal
      v-else
      ref="modal"
      :show="show"
      :initial-focus="'dialog'"
      :title="label"
      size="narrow"
      @update:show="show = $event"
    >
      <div ref="fields" class="ik-filter-toolbar__fields">
        <slot />
      </div>
      <template #footer>
        <ModalFooter>
          <Button :disabled="activeCount <= 0" @click="reset">{{ resetLabel }}</Button>
          <Button variant="primary" @click="show = false">{{ doneLabel }}</Button>
        </ModalFooter>
      </template>
    </Modal>
  </span>
</template>

<script setup lang="ts">
// A "Filters" button whose panel holds a list's filters, on its own: in a
// card's or a page header's `#actions`, where a list has no search (2.59.0;
// the root's `FilterPopover` on its own, healthinator's condition activity,
// cheatinator's sessions). `FilterToolbar` draws the same button beside its
// search. By default (`filterButton="icon"`) a quiet funnel named and titled
// "Filters" ("Filters, 2 active" while `activeCount` is set,
// `activeCountText` in another language), the count in a badge on its top
// right corner; `filterButton="label"` is a framed button saying `label`,
// the count in a brand pill. Its panel is a popover on the top layer under
// the button's right end on a desktop (320px, 640px with two
// `FilterColumn`s; focus on the panel, Tab to the first field, Escape back
// to the button, Reset under the fields) and a `Modal` sheet with Reset and
// Done on a phone. `v-model:show` is whether it is open; `reset` asks the
// application to clear its filters.
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useMediaQuery } from '../composables/useMediaQuery'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import Button from './Button.vue'
import '../styles/count-badge.css'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'

const props = withDefaults(defineProps<{
  /** How many filters are set: the count on the button; Reset is disabled at zero. */
  activeCount?: number
  /** The button's name (and words with `filterButton="label"`), the panel's and the sheet's title. */
  label?: string
  resetLabel?: string
  /** The sheet's button that closes it (a phone). */
  doneLabel?: string
  /** `icon`: a quiet funnel with the count in a badge; `label`: a framed button saying `label`. */
  filterButton?: 'icon' | 'label'
  /** What the funnel's name adds while filters are set: "2 active". */
  activeCountText?: (count: number) => string
  /** The button's size: `large` (36px, a search's height) by default. */
  size?: 'small' | 'toolbar' | 'medium' | 'large'
}>(), {
  activeCount: 0,
  label: 'Filters',
  resetLabel: 'Reset filters',
  doneLabel: 'Done',
  filterButton: 'icon',
  activeCountText: (count: number) => `${count} active`,
  size: 'large',
})
const iconButton = computed(() => props.filterButton === 'icon')
const iconName = computed(() => (props.activeCount > 0 ? `${props.label}, ${props.activeCountText(props.activeCount)}` : props.label))

const show = defineModel<boolean>('show', { default: false })

const emit = defineEmits<{
  /** A Reset button was pressed: the application clears its filters. */
  reset: []
}>()

defineSlots<{
  /** The filters: `FilterField`s with a control each. */
  default?(): unknown
}>()

const panelId = useId()
const host = useTemplateRef<HTMLElement>('host')
const trigger = useTemplateRef<InstanceType<typeof Button>>('trigger')
const popover = useTemplateRef<HTMLElement>('popover')
const fields = useTemplateRef<HTMLElement>('fields')

const isPhone = useMediaQuery(`(max-width: ${IK_MOBILE_BREAKPOINT}px)`)
const modal = useTemplateRef<InstanceType<typeof Modal>>('modal')
const sheet = computed(() => isPhone.value)
const triggerElement = () => trigger.value?.$el as HTMLElement | undefined

const anchored = useAnchoredPopover({
  anchor: triggerElement,
  popover,
  align: 'end',
  gap: 6,
  inside: () => [host.value],
  onDismiss: () => close(),
})

// Whether the popover is up now (the sheet is the Modal's own).
const popoverShown = ref(false)
// What opened it, a pointer or the keyboard: the focus goes back to the button as it came.
let openedBy: InputModality | null = null

function openPopover() {
  if (popoverShown.value) return
  openedBy = lastInputModality()
  popoverShown.value = true
  void nextTick(() => {
    if (!show.value || sheet.value) return
    anchored.show()
    popover.value?.focus({ preventScroll: true })
  })
}

function closePopover(refocus = false) {
  if (!popoverShown.value) return
  // Before anything hides: what has the focus in it says how it goes back.
  const quiet = returnsQuietly(openedBy, document.activeElement)
  popoverShown.value = false
  anchored.hide()
  const button = triggerElement()
  if (refocus && button) returnFocus(button, quiet)
}

/** The application's model follows; the popover follows the model. */
function close(refocus = false) {
  show.value = false
  closePopover(refocus)
}

function toggle() {
  if (show.value) close(true)
  else show.value = true
}

// The application clears its filters on `reset`, so the count drops and the
// Reset button disables itself: a disabled button loses focus to the page
// (the panel still open, Escape no longer heard). Focus goes to the panel
// instead, as on open, in the popover and in the sheet alike.
function reset() {
  emit('reset')
  void nextTick(() => {
    if (!show.value) return
    const panel = fields.value
    if (!panel) return
    const active = document.activeElement as HTMLElement | null
    if (active && panel.contains(active) && !active.matches(':disabled')) return
    if (sheet.value) modal.value?.placeFocus()
    else popover.value?.focus({ preventScroll: true })
  })
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && show.value && !sheet.value) {
    event.preventDefault()
    close(true)
  }
}

function onPanelKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  event.preventDefault()
  event.stopPropagation()
  close(true)
}

function onFocusout(event: FocusEvent) {
  if (sheet.value) return
  const to = event.relatedTarget as Node | null
  if (!to || host.value?.contains(to)) return
  close()
}

watch([show, sheet], ([open, onSheet]) => {
  if (open && !onSheet) openPopover()
  else closePopover()
}, { immediate: true })
</script>

<style>
.ik-filter-toolbar__filters {
  display: inline-flex;
  flex: none;
}

/* The count: a brand pill after the words. */
.ik-filter-toolbar__button--icon {
  position: relative;
}

/* On the funnel alone: an 18px funnel in the 36px button, the count a 14px
   badge on its top right corner, 1px inside the button's, so it covers the
   funnel's corner only and never leaves the button (two digits grow it to
   the left). */
.ik-filter-toolbar__button--icon .ik-button__icon {
  width: 18px;
  height: 18px;
}

.ik-filter-toolbar__button--icon .ik-filter-toolbar__count--badge {
  position: absolute;
  top: 1px;
  right: 1px;
  margin: 0;
  box-shadow: 0 0 0 2px var(--ik-card-background, var(--color-surface-1, #161618));
}

/* The count's look: styles/count-badge.css (a segment's badge the same). */
.ik-filter-toolbar__count {
  margin-left: 2px;
  vertical-align: text-bottom;
}

/* The panel: on the top layer, placed by the component; the fields, then Reset. */
.ik-filter-toolbar__panel {
  position: fixed;
  inset: auto;
  display: grid;
  gap: 14px;
  box-sizing: border-box;
  width: 320px;
  max-width: calc(100vw - 16px);
  margin: 0;
  padding: 14px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background: var(--color-surface-2);
  color: var(--color-text);
  box-shadow: 0 12px 32px rgba(0, 0, 0, .45), 0 2px 8px rgba(0, 0, 0, .3);
  pointer-events: auto;
  opacity: 1;
  transform: none;
  transition:
    opacity .15s ease,
    transform .15s ease,
    display .15s allow-discrete,
    overlay .15s allow-discrete;
}

/* It takes focus on open as a whole, not as a control: no ring. */
.ik-filter-toolbar__panel:focus {
  outline: none;
}

.ik-filter-toolbar__panel:not(:popover-open) {
  display: none;
  opacity: 0;
  transform: translateY(-4px);
}

.ik-filter-toolbar__panel[data-placement="top"]:not(:popover-open) {
  transform: translateY(4px);
}

@starting-style {
  .ik-filter-toolbar__panel:popover-open {
    opacity: 0;
    transform: translateY(-4px);
  }

  .ik-filter-toolbar__panel[data-placement="top"]:popover-open {
    transform: translateY(4px);
  }
}

.ik-filter-toolbar__panel::backdrop {
  background: transparent;
}

.ik-filter-toolbar__fields {
  display: grid;
  gap: 12px;
  min-width: 0;
}
/* Fields in two `FilterColumn`s: on a desktop the popover is 640px wide,
   two 293px columns 20px apart, side by side and top-aligned (the sheet
   stays one column, the columns one under the other, 12px apart as any
   two). A lone column (the other behind a `v-if`) is a one-column panel. */
.ik-filter-toolbar__panel:has(> .ik-filter-toolbar__fields > .ik-filter-column ~ .ik-filter-column) {
  width: 640px;
}
.ik-filter-toolbar__panel > .ik-filter-toolbar__fields:has(> .ik-filter-column ~ .ik-filter-column) {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 20px;
}

.ik-filter-toolbar__reset {
  width: 100%;
}

@media (prefers-reduced-motion: reduce) {
  .ik-filter-toolbar__panel {
    transition: none;
  }
}
</style>
