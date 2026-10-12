<script setup lang="ts">
import { computed } from 'vue'
import { useNowTick } from '../composables/useNowTick'
import PageHeader from './PageHeader.vue'
import {
  dashboardDateLabel,
  dashboardGreeting,
} from './dashboardHeader'

const props = withDefaults(defineProps<{
  username?: string | null
  locale?: string
}>(), {
  username: '',
  locale: 'en-US',
})

const now = useNowTick()
const displayName = computed(() => props.username?.trim() ?? '')
const greeting = computed(() => dashboardGreeting(now.value))
const dateLabel = computed(() => dashboardDateLabel(now.value, props.locale))
</script>

<template>
  <PageHeader collapse-actions-on-mobile>
    <template #title>
      {{ greeting }}<template v-if="displayName">, <span class="inator-dashboard-header__username">{{ displayName }}</span></template>
    </template>
    <template #subtitle>
      <span class="inator-dashboard-header__date">{{ dateLabel }}</span>
    </template>
    <template v-if="$slots.meta" #meta>
      <slot name="meta" />
    </template>
    <template v-if="$slots.actions" #actions>
      <slot name="actions" />
    </template>
    <template v-if="$slots['mobile-actions']" #mobile-actions>
      <slot name="mobile-actions" />
    </template>
  </PageHeader>
</template>

<style scoped>
.inator-dashboard-header__username {
  color: var(--color-brand, var(--inator-color-text-muted));
}

.inator-dashboard-header__date {
  color: var(--color-text-muted, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}
</style>
