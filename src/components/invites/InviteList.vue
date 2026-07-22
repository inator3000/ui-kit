<!--
  InviteList.vue — compact data-dense list of invites.

  Renders empty state if `invites` is empty.

  props:
    invites:   Invite[]
    baseUrl:   string | undefined — used to render copy-link option in row menu
    title:     string  (default 'Invites')
    subtitle:  string  (default short blurb)

  emits:
    generate                       — user clicked "New invite"
    revoke    (invite: Invite)     — user picked revoke in the row menu
    copy-code (code: string)       — user picked copy code
    copy-link (url: string)        — user picked copy link (only when baseUrl is set)
-->
<template>
  <section class="ak-list-card">
    <header class="ak-list-head">
      <div class="ak-list-title">
        <h2>{{ title }}</h2>
        <span v-if="invites.length" class="ak-list-count">({{ invites.length }})</span>
      </div>
      <p class="ak-list-sub">{{ subtitle }}</p>
      <ActionButton
        class="ak-list-action"
        size="small"
        :disabled="loading"
        @click="$emit('generate')"
      >New invite</ActionButton>
    </header>

    <div v-if="loading" class="ak-empty ak-empty--loading">Loading invites…</div>

    <!-- empty state -->
    <div v-else-if="!invites.length" class="ak-empty">No invites yet.</div>

    <!-- list -->
    <table v-else class="ak-table">
      <thead>
        <tr>
          <th class="ak-col-code">Code</th>
          <th>For</th>
          <th class="ak-col-created">Created</th>
          <th class="ak-col-expires">Expires</th>
          <th class="ak-col-status">Status</th>
          <th class="ak-col-actions"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="inv in invites" :key="inv.code">
          <td class="ak-col-code"><InviteCodeChip :code="inv.code" /></td>
          <td class="ak-for">
            <div class="ak-for-content">
              <span :class="inv.note ? 'ak-text' : 'ak-text-mute'" :title="inv.note || 'unassigned'">
                {{ inv.note || 'unassigned' }}
              </span>
              <span v-if="inv.status === 'redeemed' && inv.redeemed_as" class="ak-redeemed-as">
                → {{ inv.redeemed_as }}
              </span>
              <span class="ak-row-sub">{{ inv.code }}</span>
            </div>
          </td>
          <td class="ak-meta ak-col-created">{{ relTime(inv.created) }}</td>
          <td class="ak-meta ak-col-expires">
            {{ inv.status === 'redeemed' ? '—' : inv.expires ? relTime(inv.expires, /*future*/ true) : 'never' }}
          </td>
          <td class="ak-col-status"><InviteStatusChip :status="inv.status" /></td>
          <td class="ak-actions">
            <ActionMenu
              :options="rowOptions(inv)"
              aria-label="Invite actions"
              @select="key => onRowAction(key, inv)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { h } from 'vue'
import ActionButton from '../ActionButton.vue'
import ActionMenu from '../ActionMenu.vue'
import InviteCodeChip   from './InviteCodeChip.vue'
import InviteStatusChip from './InviteStatusChip.vue'

export type InviteStatus = 'unused' | 'redeemed' | 'expired' | 'revoked'
export interface Invite {
  code: string
  note: string
  status: InviteStatus
  created: string
  expires: string | null
  redeemed_at?: string | null
  redeemed_as?: string | null
}

const props = withDefaults(defineProps<{
  invites: Invite[]
  baseUrl?: string
  title?: string
  subtitle?: string
  loading?: boolean
}>(), {
  title: 'Invites',
  subtitle: 'This is an invite-only instance — there are no public signups.',
  loading: false,
})

const emit = defineEmits<{
  (e: 'generate'): void
  (e: 'revoke',    inv: Invite): void
  (e: 'copy-code', code: string): void
  (e: 'copy-link', url: string): void
}>()

function rowOptions(inv: Invite) {
  const items: any[] = [{ label: 'Copy code', key: 'copy-code' }]
  if (props.baseUrl && inv.status === 'unused') {
    items.push({ label: 'Copy share link', key: 'copy-link' })
  }
  if (inv.status === 'unused') {
    items.push({ type: 'divider', key: 'd1' })
    items.push({
      // naive-ui treats `label` as a render fn when it's a function — passing
      // a bare vnode (h('span', …)) doesn't render. Wrap it.
      label: () => h('span', { style: { color: 'var(--color-danger, #ff8fa1)' } }, 'Revoke'),
      key: 'revoke',
    })
  }
  return items
}

async function _copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function relTime(iso: string | null, future = false): string {
  if (!iso) return 'never'
  const now = Date.now()
  const then = new Date(iso.replace(' ', 'T') + (iso.includes('T') || iso.includes(' ') ? '' : 'T00:00:00') + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  const diff = future ? (then - now) / 1000 : (now - then) / 1000
  const suffix = future ? '' : ' ago'
  const prefix = future ? 'in ' : ''
  if (diff < -60) return 'expired' // future date already in the past
  if (Math.abs(diff) < 60) return future ? 'soon' : 'just now'
  if (Math.abs(diff) < 3600) return `${prefix}${Math.round(Math.abs(diff) / 60)}m${suffix}`
  if (Math.abs(diff) < 86400) return `${prefix}${Math.round(Math.abs(diff) / 3600)}h${suffix}`
  if (Math.abs(diff) < 86400 * 30) return `${prefix}${Math.round(Math.abs(diff) / 86400)}d${suffix}`
  return iso.slice(0, 10)
}

function onRowAction(key: string | number, inv: Invite) {
  if (key === 'copy-code') {
    void _copy(inv.code)
    emit('copy-code', inv.code)
  }
  if (key === 'copy-link') {
    const url = `${props.baseUrl}/register?invite=${inv.code}`
    void _copy(url)
    emit('copy-link', url)
  }
  if (key === 'revoke') emit('revoke', inv)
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
.ak-empty--loading {
  color: var(--color-text-mute, #a0a0a8);
  font-weight: 400;
}

.ak-table { width: 100%; border-collapse: separate; border-spacing: 0; }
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

.ak-for { width: 100%; max-width: 0; min-width: 0; overflow: hidden; color: var(--color-text-strong, #e2e3e5); }
.ak-for-content { display: flex; width: 100%; max-width: 480px; align-items: center; min-width: 0; }
.ak-text,
.ak-text-mute { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-text { color: var(--color-text-strong, #e2e3e5); }
.ak-text-mute { color: var(--color-text-dim, #90909a); }
.ak-redeemed-as {
  margin-left: 8px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-caption);
}
.ak-row-sub {
  display: none;
  margin-top: 3px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 600;
  letter-spacing: .5px;
  color: var(--color-text-mute, #a0a0a8);
  white-space: nowrap;
}
.ak-meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: var(--inator-font-caption); color: var(--color-text-mute, #a0a0a8); white-space: nowrap; }
.ak-col-created,
.ak-col-expires,
.ak-col-status { text-align: center !important; }
.ak-col-code,
.ak-col-created,
.ak-col-expires,
.ak-col-status,
.ak-col-actions {
  width: 1%;
  white-space: nowrap;
}
.ak-actions { text-align: right; }

/* Start compacting before the table can squeeze the row menu off-screen. */
@media (max-width: 1180px) {
  .ak-table thead th,
  .ak-table tbody td { padding-left: 14px; padding-right: 14px; }
  .ak-for-content { gap: 8px; flex-wrap: nowrap; }
  .ak-redeemed-as { margin-left: 0; }
  .ak-actions {
    padding-left: 8px !important;
    white-space: nowrap;
  }
}

@media (max-width: 900px) {
  .ak-col-created,
  .ak-col-expires { display: none; }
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
  .ak-for { grid-column: 1; width: auto; max-width: none; overflow: visible; }
  .ak-for-content {
    width: 100%;
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
  }
  .ak-text,
  .ak-text-mute { width: 100%; }
  .ak-col-created,
  .ak-col-expires,
  .ak-col-code { display: none; }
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
  .ak-redeemed-as { display: none; }
}
</style>
