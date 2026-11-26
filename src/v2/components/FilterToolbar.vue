<template>
  <div class="ik-filter-toolbar">
    <div v-if="slots.search" class="ik-filter-toolbar__search ik-filter-toolbar__search--own">
      <slot name="search" />
    </div>
    <SearchInput
      v-else
      v-model="search"
      class="ik-filter-toolbar__search"
      :placeholder="searchPlaceholder"
      :aria-label="searchAriaLabel"
      :disabled="searchDisabled"
      enterkeyhint="search"
    />
    <span v-if="slots.default" ref="host" class="ik-filter-toolbar__filters" @focusout="onFocusout">
      <Button
        ref="trigger"
        class="ik-filter-toolbar__button"
        :class="{ 'ik-filter-toolbar__button--icon': iconButton }"
        size="large"
        :variant="iconButton ? 'quiet' : undefined"
        :icon-only="iconButton"
        :aria-label="iconButton ? iconName : undefined"
        :title="iconButton ? iconName : undefined"
        :aria-haspopup="sheet ? 'dialog' : undefined"
        :aria-expanded="showFilters"
        :aria-controls="sheet ? undefined : panelId"
        @click="toggle"
        @keydown="onTriggerKeydown"
      >
        <template #icon>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 3h12l-4.5 5.5V13l-3-1.5V8.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
          <span v-if="iconButton && activeCount > 0" class="ik-filter-toolbar__count ik-filter-toolbar__count--badge">{{ activeCount }}</span>
        </template>
        {{ filterLabel }}
        <span v-if="activeCount > 0" class="ik-filter-toolbar__count">{{ activeCount }}</span>
      </Button>
      <div
        v-if="!sheet"
        :id="panelId"
        ref="popover"
        class="ik-filter-toolbar__panel"
        popover="manual"
        role="group"
        tabindex="-1"
        :aria-label="filterLabel"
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
        :show="showFilters"
        :initial-focus="'dialog'"
        :title="filterLabel"
        size="narrow"
        @update:show="showFilters = $event"
      >
        <div ref="fields" class="ik-filter-toolbar__fields">
          <slot />
        </div>
        <template #footer>
          <ModalFooter>
            <Button :disabled="activeCount <= 0" @click="reset">{{ resetLabel }}</Button>
            <Button variant="primary" @click="showFilters = false">{{ doneLabel }}</Button>
          </ModalFooter>
        </template>
      </Modal>
    </span>
    <div v-if="slots.trailing" class="ik-filter-toolbar__trailing">
      <slot name="trailing" />
    </div>
  </div>
</template>

<script setup lang="ts">
// The row over a list: a search, a "Filters" button whose panel holds the
// list's other filters, and the list's own controls after them (`#trailing`:
// a sort chip, a view toggle). One row with 10px between the parts: the
// search (the v2 `SearchInput`, `enterkeyhint="search"` so a phone's
// keyboard says Search, 200px at the least) takes the width the others
// leave, the button is its height (36px), the trailing part stands at the
// right end. Rendered once, whatever the width: on a phone (767px and
// under) the trailing part takes a line of its own under the search, 10px
// below, so a page keeps one toolbar and one set of controls (the root hid
// `#trailing` there, and thinginator drew its sort twice); controls that
// line cannot hold wrap onto another, 8px below, so nothing is cut off at
// the card's edge. Attributes land on the row.
//
// The button is the kit's `Button`: by default (`filterButton="icon"`) a
// quiet 36px funnel alone, named "Filters" (`filterLabel`; "Filters, 2
// active" while `activeCount` is above zero, its title the same), the count
// in a brand badge on its top right corner; `filterButton="label"` is the
// framed button with the funnel, the word and the count in a pill. It
// opens the panel: on a desktop a popover on the top layer under the
// button's right end, 6px below, 320px wide on a 14px radius with the
// kit's second surface, the fields (`FilterField`s, 12px apart; in two
// `FilterColumn`s for a long panel, which makes it 640px wide, the columns
// side by side) and a "Reset filters" button (`resetLabel`, disabled while nothing is active)
// under them; focus goes to the panel itself (named by `filterLabel`, no
// ring), not to a field, so no field is lit until the keyboard reaches it:
// Tab goes to the first field, Escape closes it and puts focus back on the
// button, a press or focus outside closes it; a Reset puts focus on the
// panel again, since it disables itself once the count is zero and a
// disabled button drops focus to the page (the panel open, no Escape to
// close it)
// (`useAnchoredPopover`: flipped above where the screen below is short,
// slid inside the viewport, closed when the button scrolls away). On a
// phone the panel is a `Modal`, which is a bottom sheet there: the fields
// in its body, Reset and "Done" (`doneLabel`) in its footer; the browser
// keeps the page inert and gives focus back to the button on close. The
// sheet itself takes focus, not its first field, so no keyboard comes up
// over the filters and no field is lit.
// `v-model:search` is the search text, `v-model:show-filters` whether the
// panel is open; `#search` puts the application's own search control (a
// query field with highlighting and suggestions) where the `SearchInput`
// stands: its box takes the same width, and the control in it is
// stretched across that box (a flex item, no less wide than 0), so an
// `<input>` fills it as the `SearchInput` would; the search props then go
// unused; `reset` is emitted by either Reset button and the
// application clears its filters.
import { computed, nextTick, ref, useId, useSlots, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '../composables/useAnchoredPopover'
import { useMediaQuery } from '../composables/useMediaQuery'
import { lastInputModality, returnFocus, returnsQuietly, type InputModality } from '../modality'
import { IK_MOBILE_BREAKPOINT } from '../constants'
import Button from './Button.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import SearchInput from './SearchInput.vue'

const props = withDefaults(defineProps<{
  /** How many filters are set: the count on the button; Reset is disabled at zero. */
  activeCount?: number
  searchPlaceholder?: string
  searchAriaLabel?: string
  searchDisabled?: boolean
  filterLabel?: string
  resetLabel?: string
  /** The sheet's button that closes it (a phone). */
  doneLabel?: string
  /** `icon`: a quiet funnel with the count in a badge; `label`: a framed button saying "Filters". */
  filterButton?: 'icon' | 'label'
  /** What the funnel's name adds while filters are set: "2 active". */
  activeCountText?: (count: number) => string
}>(), {
  activeCount: 0,
  searchPlaceholder: 'Search…',
  searchAriaLabel: 'Search',
  searchDisabled: false,
  filterLabel: 'Filters',
  resetLabel: 'Reset filters',
  doneLabel: 'Done',
  filterButton: 'icon',
  activeCountText: (count: number) => `${count} active`,
})
const iconButton = computed(() => props.filterButton === 'icon')
const iconName = computed(() => (props.activeCount > 0 ? `${props.filterLabel}, ${props.activeCountText(props.activeCount)}` : props.filterLabel))

const search = defineModel<string>('search', { default: '' })
const showFilters = defineModel<boolean>('showFilters', { default: false })

const emit = defineEmits<{
  /** A Reset button was pressed: the application clears its filters. */
  reset: []
}>()

defineSlots<{
  /** The application's own search control, instead of the kit's
   * `SearchInput`, stretched across the search's place and width (a query
   * field with highlighting and suggestions); `v-model:search` and the
   * search props are then unused. */
  search?(): unknown
  /** The filters: `FilterField`s with a control each. Without it there is no Filters button. */
  default?(): unknown
  /** The list's own controls after the button: a sort chip, a view toggle. */
  trailing?(): unknown
}>()

const slots = useSlots()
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
    if (!showFilters.value || sheet.value) return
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
  showFilters.value = false
  closePopover(refocus)
}

function toggle() {
  if (showFilters.value) close(true)
  else showFilters.value = true
}

// The application clears its filters on `reset`, so the count drops and the
// Reset button disables itself: a disabled button loses focus to the page
// (the panel still open, Escape no longer heard). Focus goes to the panel
// instead, as on open, in the popover and in the sheet alike.
function reset() {
  emit('reset')
  void nextTick(() => {
    if (!showFilters.value) return
    const panel = fields.value
    if (!panel) return
    const active = document.activeElement as HTMLElement | null
    if (active && panel.contains(active) && !active.matches(':disabled')) return
    if (sheet.value) modal.value?.placeFocus()
    else popover.value?.focus({ preventScroll: true })
  })
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && showFilters.value && !sheet.value) {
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

watch([showFilters, sheet], ([show, onSheet]) => {
  if (show && !onSheet) openPopover()
  else closePopover()
}, { immediate: true })
</script>

<style>
.ik-filter-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ik-filter-toolbar__search {
  flex: 1 1 200px;
  min-width: 0;
}

/* The application's own control fills the box, as the SearchInput does. */
.ik-filter-toolbar__search--own {
  display: flex;
  align-items: center;
}

.ik-filter-toolbar__search--own > * {
  flex: 1 1 auto;
  min-width: 0;
}

.ik-filter-toolbar__filters {
  display: inline-flex;
  flex: none;
}

.ik-filter-toolbar__trailing {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  margin-inline-start: auto;
}

/* A phone: the trailing part on a line of its own under the search; what
   that line cannot hold wraps onto the next, 8px below, nothing cut off
   (thinginator's sort and view toggle, 394px of a 312px line). */
@media (max-width: 767px) {
  .ik-filter-toolbar__trailing {
    flex-basis: 100%;
    margin-inline-start: 0;
  }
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
  min-width: 14px;
  height: 14px;
  margin: 0;
  padding: 0 3px;
  box-shadow: 0 0 0 2px var(--ik-card-background, var(--color-surface-1, #161618));
}

.ik-filter-toolbar__count {
  display: inline-grid;
  box-sizing: border-box;
  min-width: 16px;
  height: 16px;
  margin-left: 2px;
  padding: 0 4px;
  place-items: center;
  border-radius: 999px;
  background: var(--color-brand, var(--color-text-muted));
  color: var(--color-brand-fg, #1a1207);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  font-weight: 750;
  line-height: 1;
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
