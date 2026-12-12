<script setup lang="ts">
import { computed, ref } from 'vue'
import { ListSection, Loading, Row, RowTile, SearchInput } from '@inator3000/ui-kit/v2'

// A picker's parts in the open, outside a dialog: the search, a group of
// rows with the chosen one ringed, a group with nothing left in it (its
// `#empty` line), and the two Loading lines (the 64px one, the compact 40px).
const query = ref('')
const picked = ref<string | null>('Crucial 16 GB DDR4')
const modules = ['Crucial 16 GB DDR4', 'Kingston Fury 32 GB', 'Samsung 8 GB SO-DIMM']
const shown = computed(() => modules.filter(name => name.toLowerCase().includes(query.value.toLowerCase())))
</script>

<template>
  <div class="ex-picker">
    <SearchInput v-model="query" placeholder="Search memory modules…" />
    <ListSection title="Memory modules" :count="shown.length" note="free, goes into the slot">
      <Row v-for="name in shown" :key="name" :selected="picked === name" @activate="picked = name">
        <template #leading><RowTile>{{ name[0] }}</RowTile></template>
        {{ name }}
      </Row>
      <template v-if="!shown.length" #empty>No module matches.</template>
    </ListSection>
    <ListSection title="In a box" :count="0" note="allowed, with a warning">
      <template #empty>Nothing in a box fits this slot.</template>
    </ListSection>
    <Loading label="Looking in the other rooms…" />
    <Loading compact label="Looking…" />
  </div>
</template>

<style scoped>
.ex-picker { display: grid; gap: 12px; }
</style>
