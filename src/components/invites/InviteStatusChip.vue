<!--
  InviteStatusChip.vue — small mono pill for invite status.

  props:
    status: 'unused' | 'redeemed' | 'expired' | 'revoked'
-->
<template>
  <span class="ak-chip" :style="palette">
    <span class="ak-chip-dot" :style="{ background: palette.dotColor }" />
    {{ status }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

type Status = 'unused' | 'redeemed' | 'expired' | 'revoked'

const props = defineProps<{ status: Status }>()

const PALETTES: Record<Status, { background: string; color: string; dotColor: string }> = {
  unused:   { background: 'rgba(255,255,255,.04)', color: 'var(--color-text, #cccccc)', dotColor: '#888888' },
  redeemed: { background: 'rgba(91,231,169,.12)',  color: 'var(--color-success, #5be7a9)',  dotColor: '#5be7a9' },
  expired:  { background: 'rgba(255,255,255,.04)', color: 'var(--color-text, #cccccc)', dotColor: '#666666' },
  revoked:  { background: 'rgba(255,107,129,.12)', color: 'var(--color-danger, #ff8fa1)',   dotColor: '#ff6b81' },
}

const palette = computed(() => PALETTES[props.status])
</script>

<style scoped>
.ak-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 9999px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  font-weight: 600;
  letter-spacing: .3px;
}
.ak-chip-dot {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
}
</style>
