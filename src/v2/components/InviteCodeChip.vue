<template>
  <span class="ik-invite-code" :class="{ 'ik-invite-code--selectable': selectable }">{{ code }}</span>
</template>

<script setup lang="ts">
// An invite code in a framed chip: the kit's monospace at 12px, bold,
// spaced, strong; 24px tall, 8px in. `selectable` (the default) lets one
// click select the whole code for copying.
withDefaults(defineProps<{
  code: string
  selectable?: boolean
}>(), { selectable: true })
</script>

<style>
.ik-invite-code {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  max-width: 100%;
  height: 24px;
  padding: 0 8px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: rgba(255, 255, 255, .025);
  color: var(--color-text-strong);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .8px;
  line-height: 1;
  white-space: nowrap;
}

.ik-invite-code--selectable {
  user-select: all;
}
</style>
