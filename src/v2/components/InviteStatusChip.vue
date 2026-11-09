<template>
  <ToneChip :tone="TONES[status]" dot compact>{{ status }}</ToneChip>
</template>

<script setup lang="ts">
// An invite's status as a compact `ToneChip` with its dot: unused and
// expired neutral, redeemed green, revoked red.
import type { InviteStatus } from '../credentials/types'
import ToneChip from './ToneChip.vue'

defineProps<{ status: InviteStatus }>()

const TONES: Record<InviteStatus, 'neutral' | 'success' | 'danger'> = {
  unused: 'neutral',
  redeemed: 'success',
  expired: 'neutral',
  revoked: 'danger',
}
</script>
