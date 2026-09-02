<template>
  <section class="ak-list-card" :aria-busy="loading || undefined">
    <header class="ak-list-head">
      <div class="ak-list-title">
        <h2>{{ title }}</h2>
        <span v-if="count" class="ak-list-count">{{ count }}</span>
      </div>
      <p class="ak-list-sub">{{ subtitle }}</p>
      <ActionButton
        v-if="actionVisible"
        class="ak-list-action"
        size="small"
        :disabled="loading"
        @click="emit('action')"
      >{{ actionLabel }}</ActionButton>
    </header>

    <div v-if="loading" class="ak-skeleton" role="status" :aria-label="loadingLabel">
      <div v-for="index in 3" :key="index" class="ak-skeleton-row" aria-hidden="true">
        <div class="ak-skel ak-skel-name" />
        <div class="ak-skel ak-skel-mono" />
        <div class="ak-skel ak-skel-chip" />
      </div>
    </div>

    <div v-else-if="empty" class="ak-empty">{{ emptyLabel }}</div>
    <slot v-else />
  </section>
</template>

<script setup lang="ts">
import ActionButton from '../ActionButton.vue'

withDefaults(defineProps<{
  title: string
  subtitle: string
  actionLabel: string
  emptyLabel: string
  loadingLabel: string
  count?: string
  loading?: boolean
  empty?: boolean
  actionVisible?: boolean
}>(), {
  count: '',
  loading: false,
  empty: false,
  actionVisible: true,
})

const emit = defineEmits<{
  action: []
}>()
</script>

<style scoped>
.ak-list-card {
  overflow: hidden;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: var(--inator-page-card-radius, 14px);
  background: var(--color-surface-1, #1c1c20);
}

.ak-list-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    'title action'
    'subtitle action';
  align-items: center;
  column-gap: 14px;
  row-gap: 6px;
  padding: 18px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--color-border, #2a2a2e);
}

.ak-list-title {
  grid-area: title;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.ak-list-title h2 {
  margin: 0;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-section);
  font-weight: 600;
  letter-spacing: -.3px;
}

.ak-list-count {
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-body);
}

.ak-list-sub {
  grid-area: subtitle;
  max-width: 520px;
  margin: 0;
  color: var(--color-text-mute, #a0a0a8);
  font-size: var(--inator-font-body);
  line-height: 1.5;
}

.ak-list-action {
  grid-area: action;
  justify-self: end;
}

.ak-empty {
  min-height: 58px;
  padding: 14px var(--inator-page-card-padding, 20px);
  display: flex;
  align-items: center;
  background: var(--color-surface-inset, #17171b);
  color: var(--color-text, #cccccc);
  font-size: var(--inator-font-body);
  font-weight: 500;
}

.ak-skeleton {
  padding: 8px var(--inator-page-card-padding, 20px) 14px;
}

.ak-skeleton-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--color-divider, #1f1f23);
}

.ak-skeleton-row:last-child { border-bottom: none; }

.ak-skel {
  height: 12px;
  border-radius: 4px;
  background: linear-gradient(
    90deg,
    rgba(255,255,255,.04) 0%,
    rgba(255,255,255,.08) 50%,
    rgba(255,255,255,.04) 100%
  );
  background-size: 200% 100%;
  animation: ak-shimmer 1.2s ease-in-out infinite;
}

.ak-skel-name { width: 30%; }
.ak-skel-mono { flex: 1; max-width: 260px; height: 14px; }
.ak-skel-chip { width: 64px; height: 18px; border-radius: 9999px; }

@keyframes ak-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.ak-list-card :deep(.ak-table) {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}

.ak-list-card :deep(.ak-table thead th) {
  padding: 10px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--color-border, #2a2a2e);
  background: rgba(255,255,255,.012);
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 600;
  letter-spacing: 1.2px;
  text-align: left;
  text-transform: uppercase;
}

.ak-list-card :deep(.ak-table tbody td) {
  padding: 12px var(--inator-page-card-padding, 20px);
  border-bottom: 1px solid var(--color-divider, #1f1f23);
  font-size: var(--inator-font-body);
  vertical-align: middle;
}

.ak-list-card :deep(.ak-table tbody tr:last-child td) { border-bottom: none; }
.ak-list-card :deep(.ak-table tbody tr:hover) { background: rgba(255,255,255,.018); }

.ak-list-card :deep(.ak-meta) {
  color: var(--color-text-mute, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
  white-space: nowrap;
}

.ak-list-card :deep(.ak-actions) { text-align: right; }

.ak-list-card :deep(.ak-row-sub) {
  display: none;
  flex-shrink: 0;
  margin-top: 3px;
  color: var(--color-text-mute, #a0a0a8);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 600;
  letter-spacing: .5px;
  white-space: nowrap;
}

@media (max-width: 1180px) {
  .ak-list-card :deep(.ak-table thead th),
  .ak-list-card :deep(.ak-table tbody td) { padding-right: 14px; padding-left: 14px; }
  .ak-list-card :deep(.ak-actions) {
    padding-left: 8px !important;
    white-space: nowrap;
  }
}

@media (max-width: 640px) {
  .ak-list-head {
    grid-template-areas:
      'title action'
      'subtitle subtitle';
    column-gap: 6px;
    row-gap: 8px;
    padding: 14px var(--inator-page-card-padding, 16px);
  }

  .ak-list-title { flex-wrap: nowrap; column-gap: 6px; }
  .ak-list-title h2 { white-space: nowrap; }
  .ak-list-count { font-size: var(--inator-font-caption); white-space: nowrap; }
  .ak-list-sub { max-width: none; }

  .ak-empty {
    min-height: 0;
    padding: 14px var(--inator-page-card-padding, 16px);
    color: var(--color-text-mute, #a0a0a8);
    font-weight: 400;
  }

  .ak-list-card :deep(.ak-table),
  .ak-list-card :deep(.ak-table tbody) { display: block; }
  .ak-list-card :deep(.ak-table thead) { display: none; }
  .ak-list-card :deep(.ak-table tbody tr) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: 10px;
    padding: 0 var(--inator-page-card-padding, 16px);
    border-bottom: 1px solid var(--color-divider, #1f1f23);
  }
  .ak-list-card :deep(.ak-table tbody tr:last-child) { border-bottom: none; }
  .ak-list-card :deep(.ak-table tbody td) {
    min-width: 0;
    padding: 11px 0;
    border-bottom: none;
  }
  .ak-list-card :deep(.ak-row-sub) { display: block; }
}
</style>
