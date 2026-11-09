<template>
  <span class="ik-masked-token">
    <span class="ik-masked-token__prefix">{{ prefix }}</span>
    <span class="ik-masked-token__bullets">{{ bullets }}</span>
    <span class="ik-masked-token__last4">{{ last4 }}</span>
  </span>
</template>

<script setup lang="ts">
// A token without revealing it: `<prefix>••••<last4>` in the kit's monospace
// at 12px in a small framed chip (24px tall, 8px in), the prefix and the
// bullets dim, the last four strong. `mask` is how many bullets.
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  prefix: string
  last4: string
  mask?: number
}>(), { mask: 24 })

const bullets = computed(() => '•'.repeat(props.mask))
</script>

<style>
.ik-masked-token {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  box-sizing: border-box;
  max-width: 100%;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: rgba(255, 255, 255, .025);
  color: var(--color-text);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}

.ik-masked-token__prefix,
.ik-masked-token__bullets {
  color: var(--color-text-dim);
}

.ik-masked-token__bullets {
  overflow: hidden;
  letter-spacing: 1px;
  text-overflow: clip;
}

.ik-masked-token__last4 {
  color: var(--color-text-strong);
}
</style>
