<template>
  <fieldset v-if="group" class="inator-form-field inator-form-field--group">
    <legend class="inator-form-field__label">
      {{ label }}
      <span v-if="optional" class="inator-form-field__meta">optional</span>
      <span v-if="hint" class="inator-form-field__meta">— {{ hint }}</span>
    </legend>
    <slot />
    <span v-if="error" class="inator-form-field__error">{{ error }}</span>
  </fieldset>

  <label v-else class="inator-form-field">
    <span class="inator-form-field__label">
      {{ label }}
      <span v-if="optional" class="inator-form-field__meta">optional</span>
      <span v-if="hint" class="inator-form-field__meta">— {{ hint }}</span>
    </span>
    <slot />
    <span v-if="error" class="inator-form-field__error">{{ error }}</span>
  </label>
</template>

<script setup lang="ts">
defineProps<{
  label: string
  group?: boolean
  optional?: boolean
  hint?: string
  error?: string
}>()
</script>

<style scoped>
.inator-form-field {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6px;
}

.inator-form-field--group {
  margin: 0;
  padding: 0;
  border: 0;
}

.inator-form-field__label {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  color: var(--color-text);
  font-size: var(--inator-font-caption);
  font-weight: 650;
  letter-spacing: -.1px;
}

.inator-form-field__meta {
  margin-left: 6px;
  color: var(--color-text-muted);
  font-size: var(--inator-font-label);
  font-weight: 400;
}

.inator-form-field__error {
  color: var(--color-error, #ff6b81);
  font-size: var(--inator-font-label);
}
</style>
