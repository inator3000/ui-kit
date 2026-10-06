<script setup lang="ts">
import CopyButton from './CopyButton.vue'

withDefaults(defineProps<{
  label: string
  value: string | null | undefined
  secret?: boolean
  display?: string
  mono?: boolean
  emptyText?: string
}>(), {
  secret: false,
  display: undefined,
  mono: false,
  emptyText: 'Not configured',
})
</script>

<template>
  <span class="inator-credential-bar-item">
    <span class="inator-credential-bar__label">{{ label }}:</span>
    <CopyButton
      v-if="value || display"
      class="inator-credential-bar-item__copy"
      :value="value"
      :label="label"
      :display="display"
      :mask="secret"
      :mono="mono"
      size="tiny"
    />
    <span v-else class="inator-credential-bar-item__empty">{{ emptyText }}</span>
  </span>
</template>

<style>
/* One box per label and value: the row breaks between items, never between
   a label and its value. A value wider than the row is cut off beside its
   label; the label keeps its width. */
.inator-credential-bar-item {
  display: flex;
  min-width: 0;
  max-width: 100%;
  flex: 0 1 auto;
  align-items: center;
  gap: 8px;
}

.inator-credential-bar-item__copy {
  min-width: 0;
  max-width: 100%;
  flex: 0 1 auto;
}

.inator-credential-bar-item__empty {
  color: #999;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.5;
  white-space: nowrap;
}
</style>
