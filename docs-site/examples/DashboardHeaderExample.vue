<script setup lang="ts">
import { ref } from 'vue'
import { DashboardHeader, SegmentedPicker, ToneChip } from '@inator3000/ui-kit/v2'

// The greeting for the hour and the login, the day under it; a reporting
// period as a small SegmentedPicker in the actions, chips in the meta row.
// The second one carries the longest login backend-kit allows: one line,
// cut with "…".
const period = ref('30d')
const periods = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
]
</script>

<template>
  <div class="ex-dash">
    <DashboardHeader username="jordan">
      <template #meta>
        <ToneChip tone="warning" dot compact>3 overdue</ToneChip>
        <ToneChip tone="brand" compact>7 added this week</ToneChip>
      </template>
      <template #actions>
        <SegmentedPicker v-model="period" :options="periods" size="small" aria-label="Reporting period" />
      </template>
    </DashboardHeader>

    <DashboardHeader username="misaka.mikoto-tokiwadai-level5.railgun-sisters-network.no-20001x" locale="en-GB" />
  </div>
</template>

<style scoped>
.ex-dash {
  display: grid;
  gap: 36px;
}
</style>
