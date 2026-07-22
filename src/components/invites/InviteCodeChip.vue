<!--
  InviteCodeChip.vue — bordered mono chip showing the invite code.

  props:
    code: string  — e.g. 'WI-7HX9-AS'
    selectable: boolean (default true) — allow text selection for copy
-->
<template>
  <span class="ak-code-chip" :class="{ 'ak-selectable': selectable }">{{ code }}</span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  code: string
  selectable?: boolean
}>(), { selectable: true })
</script>

<style scoped>
.ak-code-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 9px;
  border-radius: 6px;
  background: rgba(255,255,255,.025);
  border: 1px solid var(--color-border, #2a2a2e);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
  font-weight: 600;
  color: var(--color-text-strong, #e2e3e5);
  letter-spacing: .8px;
  white-space: nowrap;
}
.ak-code-chip.ak-selectable { user-select: all; }
</style>
