<!--
  StatusChip.vue — small mono pill for token status.

  props:
    status: 'active' | 'expired' | 'revoked'
-->
<template>
  <ToneChip :tone="tone" dot compact>{{ status }}</ToneChip>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ToneChip from '../ToneChip.vue'
import type { TokenStatus } from '../credentialTypes'

type Status = TokenStatus

const props = defineProps<{ status: Status }>()

const TONES: Record<Status, 'neutral' | 'success' | 'danger'> = {
  active: 'success',
  expired: 'neutral',
  revoked: 'danger',
}

const tone = computed(() => TONES[props.status])
</script>
