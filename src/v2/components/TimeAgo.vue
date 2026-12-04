<script setup lang="ts">
// How long ago (or until) a moment is, in a few letters: "45s ago", "3h ago",
// "in 2d". The full date and time, in the page's format with seconds, is the
// element's tooltip (`title`) and its `datetime`, so a reader and a screen
// reader can get the exact moment. Every TimeAgo on the page re-renders on one
// shared tick (`useNowTick`, 10s; the root's TimeAgo shares it); `live: false`
// draws it once, for a list of old rows. The root's `TimeAgo`, the same props,
// on a native `<time>` instead of a naive tooltip.
import { computed } from 'vue'
import { formatDateTime } from '../datetime/format'
import { useNowTick } from '../composables/useNowTick'
import { timeAgo } from '../composables/useTimeAgo'

const props = withDefaults(defineProps<{
  /** The moment: an ISO string; empty shows `placeholder`. */
  value: string | null | undefined
  /** Shown when there is no `value`. */
  placeholder?: string
  /** Muted and at the body's size (13px), for a row's secondary line. */
  muted?: boolean
  /** Re-render on the shared tick (default true). */
  live?: boolean
}>(), {
  placeholder: '—',
  muted: false,
  live: true,
})

// Subscribe only when live, so static rows cost no re-render.
const now = props.live ? useNowTick() : null

// Read only while there is a value (the template shows the placeholder else).
const ago = computed(() => {
  if (now) void now.value
  return timeAgo(props.value)
})
const full = computed(() => formatDateTime(props.value, { autoStyle: 'numeric', seconds: true, empty: props.placeholder }))
</script>

<template>
  <time
    v-if="value"
    class="ik-time-ago"
    :class="{ 'ik-time-ago--muted': muted }"
    :datetime="value"
    :title="full"
  >{{ ago }}</time>
  <span v-else class="ik-time-ago" :class="{ 'ik-time-ago--muted': muted }">{{ placeholder }}</span>
</template>

<style>
.ik-time-ago {
  cursor: help;
}

span.ik-time-ago { cursor: default; }

.ik-time-ago--muted {
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
}
</style>
