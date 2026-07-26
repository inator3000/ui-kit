<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(defineProps<{
  title?: string
  hint?: string
  columns?: 2 | 3 | 4 | 5
  ariaLabel?: string
  inline?: boolean
}>(), {
  title: 'Credentials',
  hint: 'Click a value to copy',
  columns: 4,
  ariaLabel: '',
  inline: false,
})

const itemsStyle = computed(() => ({
  '--inator-credential-strip-columns': String(props.columns),
}))
const titleId = useId()
</script>

<template>
  <section
    class="inator-credential-strip"
    :class="{ 'inator-credential-strip--inline': inline }"
    :aria-label="ariaLabel || (inline ? title : undefined)"
    :aria-labelledby="ariaLabel || inline ? undefined : titleId"
  >
    <header v-if="!inline" class="inator-credential-strip__header">
      <h2 :id="titleId" class="inator-credential-strip__title">{{ title }}</h2>
      <span v-if="hint" class="inator-credential-strip__hint">{{ hint }}</span>
    </header>
    <div class="inator-credential-strip__items" :style="itemsStyle">
      <slot />
    </div>
    <footer v-if="$slots.footer" class="inator-credential-strip__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style>
.inator-credential-strip {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--inator-page-card-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--inator-page-card-background);
}

.inator-credential-strip__header {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 10px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--color-divider);
}

.inator-credential-strip__title {
  flex: 0 0 auto;
  margin: 0;
  color: var(--color-text-strong);
  font-size: var(--inator-font-section);
  font-weight: 700;
  letter-spacing: -.3px;
}

.inator-credential-strip__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-credential-strip__items {
  display: grid;
  min-width: 0;
  grid-template-columns: repeat(var(--inator-credential-strip-columns), minmax(0, 1fr));
  gap: 1px;
  background: var(--color-divider);
}

.inator-credential-strip__footer {
  padding: 11px 16px;
  border-top: 1px solid var(--color-divider);
}

.inator-credential-strip--inline {
  border-radius: 6px;
  background: color-mix(in srgb, var(--inator-page-card-background) 98%, white);
}

.inator-credential-strip--inline .inator-credential-strip__items {
  display: flex;
  min-height: 44px;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 8px 12px;
  background: transparent;
}

@media (max-width: 900px) {
  .inator-credential-strip:not(.inator-credential-strip--inline) .inator-credential-strip__items {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 340px) {
  .inator-credential-strip:not(.inator-credential-strip--inline) .inator-credential-strip__items {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
