<template>
  <div class="inator-filter-toolbar">
    <SearchInput
      v-model="search"
      :placeholder="searchPlaceholder"
      :aria-label="searchAriaLabel"
      :disabled="searchDisabled"
    />
    <FilterPopover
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
  </div>
</template>

<script setup lang="ts">
import FilterPopover from './FilterPopover.vue'
import SearchInput from './SearchInput.vue'

withDefaults(defineProps<{
  activeCount?: number
  searchPlaceholder?: string
  searchAriaLabel?: string
  searchDisabled?: boolean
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
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

@media (max-width: 560px) {
  .inator-filter-toolbar {
    gap: 8px;
  }
}
</style>
