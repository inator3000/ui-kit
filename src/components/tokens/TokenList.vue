<!--
  TokenList.vue — compact data-dense list of API tokens.

  Renders an empty state if `tokens` is empty.

  props:
    tokens:    Token[]
    title:     string  (default 'API tokens')
    subtitle:  string  (default short blurb)

  emits:
    create                   — user clicked "Create token"
    revoke   (token: Token)  — user clicked revoke in the row menu
    rename   (token: Token)
    rotate   (token: Token)
-->
<template>
  <section class="ak-list-card">
    <header class="ak-list-head">
      <div class="ak-list-title">
        <h2>{{ title }}</h2>
        <span v-if="tokens.length" class="ak-list-count">
          ({{ activeCount }} active)
        </span>
      </div>
      <p class="ak-list-sub">{{ subtitle }}</p>
      <ActionButton
        class="ak-list-action"
        size="small"
        :disabled="loading"
        @click="$emit('create')"
      >Create token</ActionButton>
    </header>

    <!-- loading skeleton -->
    <div v-if="loading" class="ak-skeleton">
      <div v-for="i in 3" :key="i" class="ak-skeleton-row">
        <div class="ak-skel ak-skel-name" />
        <div class="ak-skel ak-skel-mono" />
        <div class="ak-skel ak-skel-chip" />
      </div>
    </div>

    <!-- empty state -->
    <div v-else-if="!tokens.length" class="ak-empty">No API tokens yet.</div>

    <!-- list -->
    <table v-else class="ak-table">
      <thead>
        <tr>
          <th class="ak-col-token">Token</th>
          <th>Name</th>
          <th class="ak-col-used">Last used</th>
          <th class="ak-col-created">Created</th>
          <th class="ak-col-status">Status</th>
          <th class="ak-col-actions"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in tokens" :key="t.id">
          <td class="ak-col-token">
            <span class="ak-token-full"><MaskedToken :prefix="t.prefix" :last4="t.last4" :mask="12" /></span>
          </td>
          <td class="ak-name">
            <div class="ak-name-content">
              <span class="ak-token-name" :title="t.name">{{ t.name }}</span>
              <span class="ak-row-sub">{{ t.prefix }}…{{ t.last4 }}</span>
            </div>
          </td>
          <td class="ak-meta ak-col-used">{{ relTime(t.last_used) }}</td>
          <td class="ak-meta ak-col-created">{{ relTime(t.created) }}</td>
          <td class="ak-col-status"><StatusChip :status="t.status" /></td>
          <td class="ak-actions">
            <ActionMenu
              :options="rowOptions(t)"
              :disabled="t.status !== 'active'"
              aria-label="Token actions"
              @select="key => onRowAction(key, t)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import ActionButton from '../ActionButton.vue'
import ActionMenu from '../ActionMenu.vue'
import MaskedToken from './MaskedToken.vue'
import StatusChip  from './StatusChip.vue'

export interface Token {
  id: string
  name: string
  prefix: string
  last4: string
  created: string
  last_used: string | null
  status: 'active' | 'expired' | 'revoked'
}

const props = withDefaults(defineProps<{
  tokens: Token[]
  title?: string
  subtitle?: string
  loading?: boolean
}>(), {
  title: 'API tokens',
  subtitle: 'Long-lived bearer tokens for CLI tools, scripts, and integrations.',
  loading: false,
})

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'revoke', token: Token): void
}>()

const activeCount = computed(() => props.tokens.filter(t => t.status === 'active').length)

function rowOptions(token: Token) {
  if (token.status !== 'active') return []
  return [{
    label: () => h('span', { style: { color: 'var(--color-danger, #ff8fa1)' } }, 'Revoke'),
    key: 'revoke',
  }]
}

function onRowAction(key: string | number, token: Token) {
  if (key === 'revoke') emit('revoke', token)
}

function relTime(iso: string | null): string {
  if (!iso) return 'never'
  const now = Date.now()
  const then = new Date(iso.replace(' ', 'T') + (iso.includes('T') || iso.includes(' ') ? '' : 'T00:00:00') + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  const diff = (now - then) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return Math.round(diff / 60) + 'm ago'
  if (diff < 86400) return Math.round(diff / 3600) + 'h ago'
  if (diff < 86400 * 30) return Math.round(diff / 86400) + 'd ago'
  return iso.slice(0, 10)
}
</script>

<style scoped>
.ak-list-card {
  background: var(--color-surface-1, #1c1c20);
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: var(--inator-page-card-radius, 14px);
  overflow: hidden;
}
.ak-list-head {
  padding: 18px var(--inator-page-card-padding, 20px);
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    'title action'
    'subtitle action';
  align-items: center;
  column-gap: 14px;
  row-gap: 6px;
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
  font-size: var(--inator-font-section);
  font-weight: 600;
  letter-spacing: -0.3px;
  color: var(--color-text-strong, #e2e3e5);
}
.ak-list-count {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-body);
}
.ak-list-sub {
  grid-area: subtitle;
  margin: 0;
  font-size: var(--inator-font-body);
  color: var(--color-text-mute, #a0a0a8);
  line-height: 1.5;
  max-width: 520px;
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
  font-size: var(--inator-font-body);
  background: var(--color-surface-inset, #17171b);
  color: var(--color-text, #cccccc);
  font-weight: 500;
}

.ak-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}
.ak-table thead th {
  text-align: left;
  padding: 10px var(--inator-page-card-padding, 20px);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--color-text-dim, #90909a);
  border-bottom: 1px solid var(--color-border, #2a2a2e);
  background: rgba(255,255,255,.012);
}
.ak-table tbody td {
  padding: 12px var(--inator-page-card-padding, 20px);
  vertical-align: middle;
  border-bottom: 1px solid var(--color-divider, #1f1f23);
  font-size: var(--inator-font-body);
}
.ak-table tbody tr:last-child td { border-bottom: none; }
.ak-table tbody tr:hover { background: rgba(255,255,255,.018); }

.ak-name { width: 100%; max-width: 0; min-width: 0; overflow: hidden; color: var(--color-text-strong, #e2e3e5); font-weight: 500; }
.ak-name-content { display: flex; width: 100%; max-width: 480px; min-width: 0; flex-direction: column; align-items: flex-start; }
.ak-token-name { display: block; width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-col-token,
.ak-col-used,
.ak-col-created,
.ak-col-status,
.ak-col-actions {
  width: 1%;
  white-space: nowrap;
}
.ak-row-sub {
  display: none;
  margin-top: 3px;
  flex-shrink: 0;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 600;
  color: var(--color-text-mute, #a0a0a8);
}
.ak-meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: var(--inator-font-caption); color: var(--color-text-mute, #a0a0a8); white-space: nowrap; }
.ak-col-used,
.ak-col-created,
.ak-col-status { text-align: center !important; }
.ak-actions { text-align: right; }

/* Loading skeleton — shimmer rows so the empty state doesn't flash. */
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
.ak-skel-name  { width: 30%; }
.ak-skel-mono  { flex: 1; max-width: 260px; height: 14px; }
.ak-skel-chip  { width: 64px; height: 18px; border-radius: 9999px; }
@keyframes ak-shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

/* Start compacting before the table can squeeze the row action off-screen. */
@media (max-width: 1180px) {
  .ak-table thead th,
  .ak-table tbody td { padding-left: 14px; padding-right: 14px; }
  .ak-actions {
    padding-left: 8px !important;
    white-space: nowrap;
  }
}

@media (max-width: 900px) {
  .ak-col-created { display: none; }
}

/* Mobile becomes a compact identity list instead of squeezing desktop columns. */
@media (max-width: 640px) {
  .ak-list-head {
    padding: 14px var(--inator-page-card-padding, 16px);
    grid-template-areas:
      'title action'
      'subtitle subtitle';
    column-gap: 6px;
    row-gap: 8px;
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
  .ak-table,
  .ak-table tbody { display: block; }
  .ak-table thead { display: none; }
  .ak-table tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    column-gap: 10px;
    padding: 0 var(--inator-page-card-padding, 16px);
    border-bottom: 1px solid var(--color-divider, #1f1f23);
  }
  .ak-table tbody tr:last-child { border-bottom: none; }
  .ak-table tbody td {
    min-width: 0;
    padding: 11px 0;
    border-bottom: none;
  }
  .ak-name { grid-column: 1; width: auto; max-width: none; overflow: visible; }
  .ak-col-used,
  .ak-col-created,
  .ak-col-token { display: none; }
  .ak-col-status {
    grid-column: 2;
    width: auto;
    padding-left: 4px !important;
  }
  .ak-actions {
    grid-column: 3;
    width: auto;
    padding-left: 0 !important;
  }
  .ak-row-sub { display: block; }
}
</style>
