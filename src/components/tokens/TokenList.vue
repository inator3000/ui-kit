<!--
  TokenList.vue — compact data-dense list of API tokens.

  Renders an empty state if `tokens` is empty.

  props:
    tokens:    Token[]
    title:     string  (default 'API tokens')
    subtitle:  string  (default short blurb)

  emits:
    create                   — user clicked "+ New token"
    revoke   (token: Token)  — user clicked revoke in the row menu
    rename   (token: Token)
    rotate   (token: Token)
-->
<template>
  <section class="ak-list-card">
    <header class="ak-list-head">
      <div>
        <div class="ak-list-title">
          <h2>{{ title }}</h2>
          <span v-if="tokens.length" class="ak-list-count">
            ({{ activeCount }} active)
          </span>
        </div>
        <p class="ak-list-sub">{{ subtitle }}</p>
      </div>
      <button class="ak-btn-primary" @click="$emit('create')">+ New token</button>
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
    <div v-else-if="!tokens.length" class="ak-empty">
      <div class="ak-empty-icon">
        <n-icon :component="KeyOutline" :size="24" />
      </div>
      <div class="ak-empty-title">No tokens yet</div>
      <p class="ak-empty-desc">
        Tokens let CLIs, scripts, and integrations talk to your instance.
        Create one per integration — and revoke it the moment it's compromised.
      </p>
      <button class="ak-btn-primary" @click="$emit('create')">+ Create first token</button>
    </div>

    <!-- list -->
    <table v-else class="ak-table">
      <thead>
        <tr>
          <th>Name</th>
          <th class="ak-col-token">Token</th>
          <th class="ak-col-used">Last used</th>
          <th class="ak-col-created">Created</th>
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="t in tokens" :key="t.id">
          <td class="ak-name">
            {{ t.name }}
            <div class="ak-row-sub">
              <MaskedToken :prefix="t.prefix" :last4="t.last4" :mask="8" />
            </div>
          </td>
          <td class="ak-col-token"><MaskedToken :prefix="t.prefix" :last4="t.last4" :mask="12" /></td>
          <td class="ak-meta ak-col-used">{{ relTime(t.last_used) }}</td>
          <td class="ak-meta ak-col-created">{{ relTime(t.created) }}</td>
          <td><StatusChip :status="t.status" /></td>
          <td class="ak-actions">
            <button
              v-if="t.status === 'active'"
              class="ak-revoke-link"
              @click="emit('revoke', t)"
            >Revoke</button>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NIcon } from 'naive-ui'
import { KeyOutline } from '@vicons/ionicons5'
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
  border-radius: 14px;
  overflow: hidden;
}
.ak-list-head {
  padding: 18px 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid var(--color-divider, #1f1f23);
}
.ak-list-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.ak-list-title h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: -0.3px;
  color: var(--color-text-strong, #e2e3e5);
}
.ak-list-count {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #555555);
  font-size: 13px;
}
.ak-list-sub {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--color-text-mute, #888888);
  line-height: 1.5;
  max-width: 520px;
}

.ak-btn-primary {
  background: var(--color-brand, #fbbf24);
  color: var(--color-brand-fg, #1a1207);
  border: none;
  padding: 9px 14px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  transition: background .15s;
}
.ak-btn-primary:hover {
  background: color-mix(in oklab, var(--color-brand, #fbbf24), white 15%);
}

.ak-empty {
  margin: 22px;
  padding: 40px 24px;
  border-radius: 10px;
  border: 1px dashed var(--color-border, #2a2a2e);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}
.ak-empty-icon {
  width: 48px;
  height: 48px;
  border-radius: 9999px;
  background: var(--color-brand-soft, rgba(251,191,36,.12));
  color: var(--color-brand, #fbbf24);
  display: grid;
  place-items: center;
}
.ak-empty-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text-strong, #e2e3e5);
}
.ak-empty-desc {
  margin: 0;
  max-width: 420px;
  font-size: 12.5px;
  color: var(--color-text-mute, #888888);
  line-height: 1.55;
  text-align: center;
}

.ak-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}
.ak-table thead th {
  text-align: left;
  padding: 10px 22px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: var(--color-text-dim, #555555);
  border-bottom: 1px solid var(--color-border, #2a2a2e);
  background: rgba(255,255,255,.012);
}
.ak-table tbody td {
  padding: 12px 22px;
  border-bottom: 1px solid var(--color-divider, #1f1f23);
  font-size: 13px;
}
.ak-table tbody tr:last-child td { border-bottom: none; }
.ak-table tbody tr:hover { background: rgba(255,255,255,.018); }

.ak-name { color: var(--color-text-strong, #e2e3e5); font-weight: 500; }
.ak-row-sub { display: none; margin-top: 6px; }
.ak-meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: 11.5px; color: var(--color-text-mute, #888888); white-space: nowrap; }
.ak-actions { text-align: right; }
.ak-revoke-link {
  background: transparent;
  border: none;
  color: var(--color-text-mute, #888888);
  cursor: pointer;
  font-size: 12px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  padding: 4px 6px;
  border-radius: 6px;
}
.ak-revoke-link:hover {
  color: var(--color-danger, #ff8fa1);
  background: rgba(255,107,129,.06);
}

/* Loading skeleton — shimmer rows so the empty state doesn't flash. */
.ak-skeleton {
  padding: 8px 22px 14px;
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

/* Mobile: collapse Token + Created columns; inline the masked token
 * under the name. Last used + status + revoke stay visible. */
@media (max-width: 640px) {
  .ak-list-head { padding: 14px 16px; flex-wrap: wrap; }
  .ak-table thead th,
  .ak-table tbody td { padding: 10px 12px; }
  .ak-table thead th:first-child,
  .ak-table tbody td:first-child { padding-left: 16px; }
  .ak-col-token,
  .ak-col-created { display: none; }
  .ak-row-sub { display: block; }
  .ak-col-used { font-size: 11px; }
}
</style>
