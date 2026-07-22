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
              <span :class="inv.note ? 'ak-text' : 'ak-text-mute'">
                {{ inv.note || 'unassigned' }}
              </span>
              <span v-if="inv.status === 'redeemed' && inv.redeemed_as" class="ak-redeemed-as">
                → {{ inv.redeemed_as }}
              </span>
              <!-- Mobile: inline the code chip with the note since the dedicated
                   column is hidden. -->
              <div class="ak-row-sub">
                <InviteCodeChip :code="inv.code" />
              </div>
            </div>
          </td>
          <td class="ak-meta ak-col-created">{{ relTime(inv.created) }}</td>
          <td class="ak-meta ak-col-expires">
            {{ inv.status === 'redeemed' ? '—' : inv.expires ? relTime(inv.expires, /*future*/ true) : 'never' }}
          </td>
          <td class="ak-col-status"><InviteStatusChip :status="inv.status" /></td>
          <td class="ak-actions">
            <n-dropdown
              :options="rowOptions(inv)"
              trigger="click"
              placement="bottom-end"
              @select="key => onRowAction(key, inv)"
            >
              <button class="ak-row-menu">⋯</button>
            </n-dropdown>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<script setup lang="ts">
import { h } from 'vue'
import { NDropdown } from 'naive-ui'
import ActionButton from '../ActionButton.vue'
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

function onRowAction(key: string, inv: Invite) {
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

.ak-for { color: var(--color-text-strong, #e2e3e5); }
.ak-for-content { display: flex; align-items: center; min-width: 0; }
.ak-text { color: var(--color-text-strong, #e2e3e5); }
.ak-text-mute { color: var(--color-text-dim, #90909a); }
.ak-redeemed-as {
  margin-left: 8px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-caption);
}
.ak-meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: var(--inator-font-caption); color: var(--color-text-mute, #a0a0a8); }
.ak-col-created,
.ak-col-expires,
.ak-col-status { text-align: center !important; }
.ak-actions { text-align: right; }
.ak-row-menu {
  background: transparent;
  border: none;
  color: var(--color-text-dim, #90909a);
  cursor: pointer;
  font-size: var(--inator-font-section);
  padding: 4px 8px;
  border-radius: 6px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
}
.ak-row-menu:hover { color: var(--color-text-strong, #e2e3e5); background: rgba(255,255,255,.03); }

.ak-row-sub { display: none; margin-top: 6px; }

/* Start compacting before the table can squeeze the row menu off-screen.
 * The code chip moves beside the note when its dedicated column is hidden. */
@media (max-width: 1180px) {
  .ak-table thead th,
  .ak-table tbody td { padding-left: 14px; padding-right: 14px; }
  .ak-col-code { display: none; }
  .ak-for-content { gap: 10px; flex-wrap: wrap; }
  .ak-redeemed-as { margin-left: 0; }
  .ak-row-sub { display: block; margin-top: 0; }
  .ak-actions {
    width: 1%;
    padding-left: 8px !important;
    white-space: nowrap;
  }
}

@media (max-width: 900px) {
  .ak-col-created,
  .ak-col-expires { display: none; }
}

/* Mobile: tighten the remaining columns. Status + row menu stay visible. */
@media (max-width: 640px) {
  .ak-list-head {
    padding: 14px var(--inator-page-card-padding, 16px);
    grid-template-areas:
      'title action'
      'subtitle subtitle';
    column-gap: 12px;
    row-gap: 8px;
  }
  .ak-list-title { flex-wrap: wrap; column-gap: 8px; }
  .ak-list-title h2 { white-space: nowrap; }
  .ak-list-sub { max-width: none; }
  .ak-empty {
    min-height: 0;
    padding: 14px var(--inator-page-card-padding, 16px);
    color: var(--color-text-mute, #a0a0a8);
    font-weight: 400;
  }
  .ak-table thead th,
  .ak-table tbody td { padding: 10px 12px; }
  .ak-table thead th:first-child,
  .ak-table tbody td:first-child { padding-left: 16px; }
}
</style>
