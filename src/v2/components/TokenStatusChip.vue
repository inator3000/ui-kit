<template>
  <ToneChip :tone="TONES[status]" dot compact>{{ status }}</ToneChip>
</template>

<script setup lang="ts">
// A token's status as a compact `ToneChip` with its dot: active green,
// expired neutral, revoked red. The root exported it as `TokenStatusChip`
// (its file was `StatusChip.vue`); v2 keeps the exported name.
import type { TokenStatus } from '../credentials/types'
import ToneChip from './ToneChip.vue'

defineProps<{ status: TokenStatus }>()

const TONES: Record<TokenStatus, 'neutral' | 'success' | 'danger'> = {
  active: 'success',
  expired: 'neutral',
  revoked: 'danger',
}
</script>
