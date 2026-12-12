<script setup lang="ts">
import { MetricCard, MetricGrid } from '@inator3000/ui-kit/v2'

// A dashboard's row of counts (thinginator's: four, the third in the brand
// tone, each with a meta line, each a link to its page); a row of three
// money figures at the large size, one with a sparkline under it and a
// colour of its own; and a compact grid of small counts, the kind a modal
// or an import summary shows, capped at three across.
const months = [12, 18, 9, 22, 15, 27, 30, 24]
const points = months.map((v, i) => `${(i / (months.length - 1)) * 100},${36 - v}`).join(' ')
</script>

<template>
  <div class="ex-metrics">
    <MetricGrid>
      <MetricCard label="Things" :value="1248" to="/things">
        <template #meta>+3 this week</template>
      </MetricCard>
      <MetricCard label="Places" :value="37" to="/places">
        <template #meta>6 top level</template>
      </MetricCard>
      <MetricCard label="Wanted" :value="12" tone="brand" to="/things?status=wanted">
        <template #meta>to get later</template>
      </MetricCard>
      <MetricCard label="Gone" :value="214" to="/things?status=gone">
        <template #meta>sold, given, thrown</template>
      </MetricCard>
    </MetricGrid>

    <MetricGrid :columns="3" :min="200">
      <MetricCard label="Income · October" tone="success" value-size="large">
        <template #value>+4,120 <small class="ex-metrics__unit">USD</small></template>
        <svg class="ex-metrics__spark" viewBox="0 0 100 36" preserveAspectRatio="none" aria-hidden="true">
          <polyline :points="points" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" />
        </svg>
      </MetricCard>
      <MetricCard label="Expense · October" tone="danger" value-size="large">
        <template #value>−2,870 <small class="ex-metrics__unit">USD</small></template>
        <template #meta>14 categories</template>
      </MetricCard>
      <MetricCard label="Net · October" color="#8ee3d8" value-size="large">
        <template #value>+1,250 <small class="ex-metrics__unit">USD</small></template>
        <template #meta>best month this year</template>
      </MetricCard>
    </MetricGrid>

    <MetricGrid :columns="3" compact>
      <MetricCard label="People" :value="312" tone="brand" compact />
      <MetricCard label="Families" :value="98" compact />
      <MetricCard label="Events" :value="1402" compact />
      <MetricCard label="Sources" :value="27" compact />
      <MetricCard label="Skipped" :value="null" compact />
      <MetricCard label="Warnings" :value="2" tone="warning" compact />
    </MetricGrid>
  </div>
</template>

<style scoped>
.ex-metrics {
  display: grid;
  gap: 28px;
}

.ex-metrics__unit {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.ex-metrics__spark {
  display: block;
  width: 100%;
  height: 36px;
}
</style>
