<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(defineProps<{
  busy?: boolean
  eyebrow?: string
  headingId?: string
  padded?: boolean
  subtitle?: string
  title: string
}>(), {
  busy: false,
  eyebrow: '',
  headingId: '',
  padded: false,
  subtitle: '',
})

const generatedHeadingId = `inator-settings-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const resolvedHeadingId = computed(() => props.headingId || generatedHeadingId)
</script>

<template>
  <section
    class="ak-settings-section"
    :aria-busy="busy || undefined"
    :aria-labelledby="resolvedHeadingId"
  >
    <header class="ak-settings-section__header">
      <div class="ak-settings-section__copy">
        <div v-if="eyebrow || $slots.eyebrow" class="ak-settings-section__eyebrow">
          <slot name="eyebrow">{{ eyebrow }}</slot>
        </div>
        <h2 :id="resolvedHeadingId" class="ak-settings-section__title">
          <slot name="title">{{ title }}</slot>
        </h2>
        <p v-if="subtitle || $slots.subtitle" class="ak-settings-section__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </p>
      </div>

      <div v-if="$slots.actions" class="ak-settings-section__actions">
        <slot name="actions" />
      </div>
    </header>

    <div
      v-if="$slots.default"
      class="ak-settings-section__body"
      :class="{ 'ak-settings-section__body--padded': padded }"
    >
      <slot />
    </div>

    <footer v-if="$slots.footer" class="ak-settings-section__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style scoped>
.ak-settings-section {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: var(--inator-page-card-radius, 14px);
  background: var(--color-surface-1, #1d1d20);
}

.ak-settings-section__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 17px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--color-divider, #1f1f23);
}

.ak-settings-section__copy {
  min-width: 0;
}

.ak-settings-section__eyebrow {
  margin-bottom: 6px;
  color: var(--color-brand, var(--inator-color-text-muted));
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
  font-weight: 700;
  line-height: 1;
  letter-spacing: .12em;
  text-transform: uppercase;
}

.ak-settings-section__title {
  margin: 0;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-section, 16px);
  font-weight: 650;
  line-height: 1.3;
  letter-spacing: -.01em;
}

.ak-settings-section__subtitle {
  max-width: 620px;
  margin: 5px 0 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
  line-height: 1.5;
}

.ak-settings-section__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.ak-settings-section__body {
  min-width: 0;
}

.ak-settings-section__body--padded {
  padding: 18px var(--inator-page-card-padding, 20px);
}

.ak-settings-section__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px var(--inator-page-card-padding, 20px);
  border-top: 1px solid var(--color-divider, #1f1f23);
  background: color-mix(in srgb, var(--color-surface-0, #18181c) 42%, transparent);
}

@media (max-width: 640px) {
  .ak-settings-section__header {
    align-items: flex-start;
    gap: 12px;
    padding: 14px var(--inator-page-card-padding, 16px);
  }

  .ak-settings-section__body--padded {
    padding: 16px var(--inator-page-card-padding, 16px);
  }

  .ak-settings-section__footer {
    padding: 11px var(--inator-page-card-padding, 16px);
  }
}
</style>
