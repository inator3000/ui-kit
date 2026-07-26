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
  <div
    class="inator-credential-strip-item"
    :class="{ 'inator-credential-strip-item--secret': secret }"
  >
    <span class="inator-credential-strip-item__label">{{ label }}</span>
    <CopyButton
      v-if="value"
      class="inator-credential-strip-item__copy"
      :value="value"
      :label="label"
      :display="display"
      :mask="secret"
      :mono="mono || secret"
      size="small"
    />
    <span v-else class="inator-credential-strip-item__empty">{{ emptyText }}</span>
  </div>
</template>

<style>
.inator-credential-strip-item {
  display: flex;
  min-width: 0;
  min-height: 64px;
  align-items: flex-start;
  justify-content: center;
  flex-direction: column;
  gap: 3px;
  padding: 10px 14px;
  background: var(--inator-page-card-background);
}

.inator-credential-strip-item__label {
  color: var(--color-text-muted);
  font-size: var(--inator-font-caption);
  line-height: 1.2;
}

.inator-credential-strip-item .inator-credential-strip-item__copy.n-button {
  max-width: 100%;
  min-width: 0;
  height: 28px;
  margin-left: -5px;
  padding: 0 5px;
  justify-content: flex-start;
  color: var(--color-text-strong);
  font-size: var(--inator-font-control);
  font-weight: 600;
}

.inator-credential-strip-item .inator-credential-strip-item__copy .n-button__content {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-credential-strip-item--secret .inator-credential-strip-item__copy.n-button {
  color: var(--color-text-dim);
}

.inator-credential-strip-item__empty {
  min-height: 28px;
  display: flex;
  align-items: center;
  color: var(--color-text-muted);
  font-size: var(--inator-font-control);
}
</style>
