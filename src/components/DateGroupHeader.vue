<template>
  <header
    class="inator-date-group-header"
    :class="{ 'inator-date-group-header--sticky': sticky }"
  >
    <div class="inator-date-group-header__heading">
      <div class="inator-date-group-header__title">
        <slot name="title">{{ title }}</slot>
      </div>
      <div v-if="$slots.meta || count !== undefined" class="inator-date-group-header__meta">
        <slot name="meta">{{ count }}</slot>
      </div>
    </div>
    <div v-if="$slots.actions" class="inator-date-group-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  count?: number
  sticky?: boolean
}>(), {
  title: '',
  count: undefined,
  sticky: false,
})
</script>

<style>
.inator-date-group-header {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--color-divider, #1f1f23);
  background: color-mix(in srgb, white 1.2%, var(--color-surface-1, #1d1d20));
}

.inator-date-group-header--sticky {
  position: sticky;
  z-index: 3;
  top: var(--inator-date-group-sticky-top, 0);
  backdrop-filter: blur(12px);
}

.inator-date-group-header__heading {
  display: flex;
  min-width: 0;
  align-items: baseline;
  gap: 10px;
}

.inator-date-group-header__title {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-body, 13px);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-date-group-header__meta {
  flex: 0 0 auto;
  color: var(--color-text-muted, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
  white-space: nowrap;
}

.inator-date-group-header__actions {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 14px;
}

@media (max-width: 767px) {
  .inator-date-group-header {
    align-items: stretch;
    flex-direction: column;
    gap: 8px;
    padding-block: 12px;
  }

  .inator-date-group-header__heading {
    width: 100%;
    justify-content: space-between;
    gap: 12px;
  }

  .inator-date-group-header__title { font-size: 12.5px; }

  .inator-date-group-header__actions {
    width: 100%;
    justify-content: flex-start;
    gap: 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .inator-date-group-header__actions::-webkit-scrollbar { display: none; }
}
</style>
