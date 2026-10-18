<template>
  <div class="inator-filter-toolbar">
    <SearchInput
      v-model="search"
      :placeholder="searchPlaceholder"
      :aria-label="searchAriaLabel"
      :disabled="searchDisabled"
      :input-props="searchInputProps"
    />
    <FilterPopover
      v-if="$slots.default"
      v-model:show="showFilters"
      :active-count="activeCount"
      :label="filterLabel"
      :reset-label="resetLabel"
      :width="popoverWidth"
      :placement="placement"
      :button-size="buttonSize"
      @reset="emit('reset')"
    >
      <slot />
    </FilterPopover>
    <div v-if="$slots.trailing" class="inator-filter-toolbar__trailing">
      <slot name="trailing" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { InputProps } from 'naive-ui'

import FilterPopover from './FilterPopover.vue'
import SearchInput from './SearchInput.vue'

withDefaults(defineProps<{
  activeCount?: number
  searchPlaceholder?: string
  searchAriaLabel?: string
  searchDisabled?: boolean
  /** Attributes for the search text field (`enterkeyhint`, `autocomplete`, …); its `aria-label` is `searchAriaLabel` unless set here. */
  searchInputProps?: InputProps['inputProps']
  filterLabel?: string
  resetLabel?: string
  popoverWidth?: number
  placement?: 'bottom-start' | 'bottom-end'
  buttonSize?: 'tiny' | 'small' | 'medium'
}>(), {
  activeCount: 0,
  searchPlaceholder: 'Search…',
  searchAriaLabel: 'Search',
  searchDisabled: false,
  searchInputProps: undefined,
  filterLabel: 'Filters',
  resetLabel: 'Reset filters',
  popoverWidth: 320,
  placement: 'bottom-end',
  buttonSize: 'medium',
})

const search = defineModel<string>('search', { default: '' })
const showFilters = defineModel<boolean>('showFilters', { default: false })

const emit = defineEmits<{
  (event: 'reset'): void
}>()
</script>

<style>
.inator-filter-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-columns: auto;
  grid-auto-flow: column;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.inator-filter-toolbar__trailing {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* Where PageHeader shows #mobile-actions (767px, the kit's breakpoint) the
   header shows the same thing, so the row leaves it out. */
@media (max-width: 767px) {
  .inator-filter-toolbar__trailing {
    display: none;
  }
}

@media (max-width: 560px) {
  .inator-filter-toolbar {
    gap: 8px;
  }
}
</style>
