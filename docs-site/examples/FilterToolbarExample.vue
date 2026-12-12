<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  AutoLoadMore, Card, CardContent, CardRows, ComboBox, FilterField, FilterToolbar, Row, Select, SelectChip, type SelectChipOption,
} from '@inator3000/ui-kit/v2'

// A list page's toolbar (thinginator's Things): the search, three filters
// in the panel (a status, a place, a tag), and the list's own controls
// after the button: a sort chip whose rows say more than the pill does,
// and a view chip. Under it the list, which grows by a page as its end
// comes near: the pager here is in memory, a page of six every half
// second, failing once on the third page to show the retry.
const search = ref('')
const filtersOpen = ref(false)
const status = ref<string | null>(null)
const place = ref<string | null>(null)
const tag = ref<string | null>(null)
const activeFilters = computed(() => [status.value, place.value, tag.value].filter(value => value !== null && value !== '').length)
function resetFilters() {
  status.value = null
  place.value = null
  tag.value = null
}

const statusOptions = [{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted' }, { value: 'gone', label: 'Gone' }]
const placeOptions = [{ value: 'office', label: 'Office' }, { value: 'garage', label: 'Garage' }, { value: 'attic', label: 'Attic' }, { value: 'studio', label: 'Studio' }]
const tagOptions = [{ value: 'camera', label: 'camera' }, { value: 'tools', label: 'tools' }, { value: 'audio', label: 'audio' }]

const sort = ref<'name' | 'added' | 'price' | 'warranty'>('name')
const sortOptions: SelectChipOption<typeof sort.value>[] = [
  { value: 'name', label: 'Name' },
  { value: 'added', label: 'Added', menuLabel: 'Recently added' },
  { value: 'price', label: 'Price' },
  { value: 'warranty', label: 'Warranty', menuLabel: 'Warranty ends' },
]
const view = ref<'rows' | 'tiles'>('rows')
const viewOptions: SelectChipOption<typeof view.value>[] = [{ value: 'rows', label: 'Rows' }, { value: 'tiles', label: 'Tiles' }]

// The list and its pager: `hasMore`, `canAppend`, `loadingMore`,
// `loadMoreError` and `append()` are what AutoLoadMore asks of one (the
// root's `useCursorPager` fits as it is).
const names = ['Nikon D750', 'Rail kit', 'Label printer', 'Soldering iron', 'Tripod', 'Field recorder']
const items = ref(names.map((name, index) => ({ id: index, name })))
const pages = ref(1)
const loading = ref(false)
const error = ref<string | null>(null)
const pager = {
  hasMore: () => pages.value < 4,
  canAppend: () => pages.value < 4 && !loading.value,
  loadingMore: () => loading.value,
  loadMoreError: () => error.value,
  items,
  async append() {
    loading.value = true
    await new Promise(resolve => setTimeout(resolve, 500))
    if (pages.value === 2 && !error.value) {
      error.value = 'The server took too long'
      loading.value = false
      return
    }
    error.value = null
    const from = items.value.length
    items.value.push(...names.map((name, index) => ({ id: from + index, name: `${name} ${pages.value + 1}` })))
    pages.value += 1
    loading.value = false
  },
}
</script>

<template>
  <div class="ex-filters">
    <Card>
      <CardContent>
        <FilterToolbar
          v-model:search="search"
          v-model:show-filters="filtersOpen"
          search-placeholder="Search things…"
          search-aria-label="Search things"
          :active-count="activeFilters"
          @reset="resetFilters"
        >
          <FilterField label="Status">
            <Select v-model="status" :options="statusOptions" placeholder="Any" clearable />
          </FilterField>
          <FilterField label="Place">
            <ComboBox v-model="place" :options="placeOptions" placeholder="Anywhere" clearable />
          </FilterField>
          <FilterField label="Tag">
            <ComboBox v-model="tag" :options="tagOptions" placeholder="Any tag" clearable />
          </FilterField>
          <template #trailing>
            <span class="ex-filters__caption">Sort</span>
            <SelectChip v-model="sort" :options="sortOptions" aria-label="Sort by" />
            <SelectChip v-model="view" :options="viewOptions" aria-label="View" />
          </template>
        </FilterToolbar>
      </CardContent>
    </Card>

    <Card>
      <CardRows>
        <Row v-for="item in items" :key="item.id">
          {{ item.name }}
          <template #trailing><span class="ex-filters__muted">{{ sort === 'name' ? 'Office' : sort }}</span></template>
        </Row>
      </CardRows>
    </Card>
    <AutoLoadMore :pager="pager" />
  </div>
</template>

<style scoped>
.ex-filters {
  display: grid;
  gap: 16px;
}
.ex-filters__caption,
.ex-filters__muted {
  color: var(--color-text-muted);
  font-size: 12px;
}
</style>
