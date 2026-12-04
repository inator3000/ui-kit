<script setup lang="ts">
// One credential of a `CredentialBar`: "Login:" and its value as a v2
// `CopyButton` (masked with `secret`), or `emptyText` when there is none.
// One box per label and value: the bar breaks between items, never between
// a label and its value; a value wider than the bar is cut beside its label.
import CopyButton from './CopyButton.vue'

withDefaults(defineProps<{
  label: string
  value: string | null | undefined
  /** Show "****" (a password); the press still copies the value. */
  secret?: boolean
  /** Shown instead of the value. */
  display?: string
  mono?: boolean
  /** Shown when there is neither a value nor `display`. */
  emptyText?: string
}>(), {
  secret: false,
  display: undefined,
  mono: false,
  emptyText: 'Not configured',
})
</script>

<template>
  <span class="ik-credential-bar-item">
    <span class="ik-credential-bar__label">{{ label }}:</span>
    <CopyButton
      v-if="value || display"
      class="ik-credential-bar-item__copy"
      :value="value"
      :label="label"
      :display="display"
      :mask="secret"
      :mono="mono"
      size="small"
    />
    <span v-else class="ik-credential-bar-item__empty">{{ emptyText }}</span>
  </span>
</template>

<style>
.ik-credential-bar-item {
  display: flex;
  min-width: 0;
  max-width: 100%;
  flex: 0 1 auto;
  align-items: center;
  gap: 8px;
}

.ik-credential-bar-item__copy {
  min-width: 0;
  max-width: 100%;
  flex: 0 1 auto;
}

.ik-credential-bar-item__empty {
  color: var(--color-text-muted, #a0a0a8);
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
}
</style>
