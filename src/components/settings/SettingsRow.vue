<script setup lang="ts">
withDefaults(defineProps<{
  controlId?: string
  description?: string
  label: string
  layout?: 'inline' | 'stacked'
}>(), {
  controlId: '',
  description: '',
  layout: 'inline',
})
</script>

<template>
  <div class="ak-settings-row" :class="`ak-settings-row--${layout}`">
    <div class="ak-settings-row__leading">
      <div v-if="$slots.icon" class="ak-settings-row__icon" aria-hidden="true">
        <slot name="icon" />
      </div>

      <div class="ak-settings-row__copy">
        <component
          :is="controlId ? 'label' : 'div'"
          class="ak-settings-row__label"
          :for="controlId || undefined"
        >
          <slot name="label">{{ label }}</slot>
        </component>
        <p v-if="description || $slots.description" class="ak-settings-row__description">
          <slot name="description">{{ description }}</slot>
        </p>
        <div v-if="$slots.meta" class="ak-settings-row__meta">
          <slot name="meta" />
        </div>
      </div>
    </div>

    <div v-if="$slots.control || $slots.default" class="ak-settings-row__control">
      <slot name="control"><slot /></slot>
    </div>
  </div>
</template>

<style scoped>
.ak-settings-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
  min-height: 64px;
  padding: 14px var(--inator-page-card-padding, 20px);
}

.ak-settings-row:not(:first-child) {
  border-top: 1px solid var(--color-divider, #1f1f23);
}

.ak-settings-row__leading {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 12px;
}

.ak-settings-row__icon {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 22%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 9%, transparent);
  color: var(--color-brand, var(--inator-color-text-muted));
  font-size: var(--inator-font-heading, 18px);
}

.ak-settings-row__copy {
  min-width: 0;
}

.ak-settings-row__label {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-control, 14px);
  font-weight: 600;
  line-height: 1.35;
}

.ak-settings-row__description {
  max-width: 620px;
  margin: 4px 0 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
  line-height: 1.5;
}

.ak-settings-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 7px;
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
  line-height: 1.4;
}

.ak-settings-row__control {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.ak-settings-row--stacked {
  grid-template-columns: minmax(0, 1fr);
  align-items: stretch;
  gap: 12px;
}

.ak-settings-row--stacked .ak-settings-row__control {
  justify-content: flex-start;
}

@media (max-width: 640px) {
  .ak-settings-row {
    gap: 16px;
    min-height: 60px;
    padding: 13px var(--inator-page-card-padding, 16px);
  }

  .ak-settings-row__leading {
    gap: 10px;
  }

  .ak-settings-row__icon {
    flex-basis: 32px;
    width: 32px;
    height: 32px;
  }
}
</style>
