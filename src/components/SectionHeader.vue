<template>
  <header class="inator-section-header" :class="{ 'inator-section-header--flush': flush }">
    <div class="inator-section-header__main">
      <h2 class="inator-section-header__title" :class="`inator-section-header__title--${size}`">
        <slot name="title">{{ title }}</slot>
      </h2>
      <span v-if="hint" class="inator-section-header__hint">{{ hint }}</span>
    </div>
    <div v-if="$slots.actions || $slots.right" class="inator-section-header__actions">
      <slot name="actions"><slot name="right" /></slot>
    </div>
  </header>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  hint?: string
  size?: 'sm' | 'md' | 'lg'
  flush?: boolean
}>(), {
  title: '',
  hint: '',
  size: 'md',
  flush: true,
})
</script>

<style>
.inator-section-header {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
}

.inator-section-header:not(.inator-section-header--flush) {
  padding: 14px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--inator-section-divider);
}

.inator-section-header__main {
  display: flex;
  min-width: 0;
  flex: 1 1 auto;
  align-items: baseline;
  gap: 10px;
}

.inator-section-header__title {
  flex: 0 0 auto;
  margin: 0;
  color: var(--color-text-strong);
  font-weight: 700;
  letter-spacing: -.3px;
  white-space: nowrap;
}

.inator-section-header__title--sm { font-size: 15px; }
.inator-section-header__title--md { font-size: var(--inator-font-section); }
.inator-section-header__title--lg { font-size: 22px; }

.inator-section-header__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-section-header__actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

@media (max-width: 420px) {
  /* The hint takes a line of its own, so the actions stay level with the
     title's line instead of centring on both. Without a hint the header is
     one line and they stay centred on the title. `:where()` keeps the
     specificity of one class, so an application's own rule for its header
     still wins. */
  .inator-section-header:where(:has(> .inator-section-header__main > .inator-section-header__hint)) {
    align-items: flex-start;
  }
  .inator-section-header__main { flex-wrap: wrap; row-gap: 3px; }
  .inator-section-header__hint { flex-basis: 100%; }
}
</style>
