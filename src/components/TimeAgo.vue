<script setup lang="ts">
import { computed } from 'vue'
import { NTooltip } from 'naive-ui'
import { timeAgo } from '../composables/useTimeAgo'
import { useNowTick } from '../composables/useNowTick'

const props = withDefaults(
  defineProps<{
    /** ISO string or null/undefined */
    value: string | null | undefined
    /** Placeholder when value is empty */
    placeholder?: string
    /** Smaller, dimmer style */
    muted?: boolean
    /** Re-render the relative text on every shared tick (default true). */
    live?: boolean
  }>(),
  { placeholder: '—', muted: false, live: true },
)

// Subscribe to the shared ticker only when `live` is true so static/historical
// rows can opt out of re-renders.
const now = props.live ? useNowTick() : null

const ago = computed(() => {
  if (now) void now.value // touch ref so this re-runs on every tick
  return props.value ? timeAgo(props.value) : props.placeholder
})
const full = computed(() => (props.value ? new Date(props.value).toLocaleString() : props.placeholder))
const triggerStyle = computed(() => {
  const base = 'cursor: help;'
  return props.muted ? `${base} color: #999; font-size: var(--inator-font-body);` : base
})
</script>

<template>
  <n-tooltip v-if="value">
    <template #trigger>
      <span :style="triggerStyle">{{ ago }}</span>
    </template>
    {{ full }}
  </n-tooltip>
  <span v-else :style="triggerStyle">{{ placeholder }}</span>
</template>
