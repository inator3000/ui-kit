<!--
  MaskedToken.vue — visual representation of a token without revealing it.
  Renders `<prefix>••••<last4>` in a small bordered chip.

  props:
    prefix:  string  — e.g. 'mn_'
    last4:   string  — last 4 chars of the token
    mask:    number  — how many bullets to render (default 24)
-->
<template>
  <span class="ak-masked">
    <span class="ak-masked-prefix">{{ prefix }}</span>
    <span class="ak-masked-bullets">{{ bullets }}</span>
    <span class="ak-masked-last4">{{ last4 }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  prefix: string
  last4: string
  mask?: number
}>(), { mask: 24 })

const bullets = computed(() => '•'.repeat(props.mask))
</script>

<style scoped>
.ak-masked {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 6px;
  background: rgba(255,255,255,.025);
  border: 1px solid var(--color-border, #2a2a2e);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  color: var(--color-text, #cccccc);
}
.ak-masked-prefix { color: var(--color-text-dim, #555555); }
.ak-masked-bullets {
  color: var(--color-text-dim, #555555);
  letter-spacing: 1px;
}
.ak-masked-last4 { color: var(--color-text-strong, #e2e3e5); }
</style>
