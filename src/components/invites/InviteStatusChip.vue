<!--
  InviteStatusChip.vue — small mono pill for invite status.

  props:
    status: 'unused' | 'redeemed' | 'expired' | 'revoked'
-->
<template>
  <ToneChip :tone="tone" dot compact>{{ status }}</ToneChip>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ToneChip from '../ToneChip.vue'
import type { InviteStatus } from '../credentialTypes'

type Status = InviteStatus

const props = defineProps<{ status: Status }>()

const TONES: Record<Status, 'neutral' | 'success' | 'danger'> = {
  unused: 'neutral',
  redeemed: 'success',
  expired: 'neutral',
  revoked: 'danger',
}

const tone = computed(() => TONES[props.status])
</script>
