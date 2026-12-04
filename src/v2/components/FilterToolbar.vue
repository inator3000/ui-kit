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
    <FilterButton
      v-if="slots.default"
      v-model:show="showFilters"
      :active-count="activeCount"
      :label="filterLabel"
      :reset-label="resetLabel"
      :done-label="doneLabel"
      :filter-button="filterButton"
      :active-count-text="activeCountText"
      @reset="emit('reset')"
    >
      <slot />
    </FilterButton>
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
import { useSlots } from 'vue'
import FilterButton from './FilterButton.vue'
import SearchInput from './SearchInput.vue'

withDefaults(defineProps<{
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

</style>
