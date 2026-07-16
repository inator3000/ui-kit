<!--
  InviteList.vue — compact data-dense list of invites.

  Renders empty state if `invites` is empty.

  props:
    invites:   Invite[]
    baseUrl:   string | undefined — used to render copy-link option in row menu
    title:     string  (default 'Invites')
    subtitle:  string  (default short blurb)

  emits:
    generate                       — user clicked "+ Generate invite"
    revoke    (invite: Invite)     — user picked revoke in the row menu
    copy-code (code: string)       — user picked copy code
    copy-link (url: string)        — user picked copy link (only when baseUrl is set)
-->
<template>
  <section class="ak-list-card">
    <header class="ak-list-head">
      <div>
        <div class="ak-list-title">
          <h2>{{ title }}</h2>
          <span v-if="invites.length" class="ak-list-count">({{ invites.length }})</span>
        </div>
        <p class="ak-list-sub">{{ subtitle }}</p>
      </div>
      <button class="ak-btn-primary" @click="$emit('generate')">+ Generate invite</button>
    </header>

    <!-- empty state -->
    <div v-if="!invites.length" class="ak-empty">
      <div class="ak-empty-icon">
        <n-icon :component="MailOutline" :size="24" />
      </div>
      <div class="ak-empty-title">No invites yet</div>
      <p class="ak-empty-desc">
        Generate one per person you want to give access to. Each invite is good for a single
        signup — once used, it stays in the list as redeemed.
      </p>
      <button class="ak-btn-primary" @click="$emit('generate')">+ Generate first invite</button>
    </div>

    <!-- list -->
    <table v-else class="ak-table">
      <thead>
        <tr>
          <th class="ak-col-code">Code</th>
          <th>For</th>
          <th class="ak-col-created">Created</th>
          <th class="ak-col-expires">Expires</th>
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="inv in invites" :key="inv.code">
          <td class="ak-col-code"><InviteCodeChip :code="inv.code" /></td>
          <td class="ak-for">
            <span :class="inv.note ? 'ak-text' : 'ak-text-mute'">
              {{ inv.note || 'unassigned' }}
            </span>
            <span v-if="inv.status === 'redeemed' && inv.redeemed_as" class="ak-redeemed-as">
              → {{ inv.redeemed_as }}
            </span>
            <!-- Mobile: inline the code chip under the note since the dedicated
                 column is hidden. -->
            <div class="ak-row-sub">
              <InviteCodeChip :code="inv.code" />
            </div>
          </td>
          <td class="ak-meta ak-col-created">{{ relTime(inv.created) }}</td>
          <td class="ak-meta ak-col-expires">
            {{ inv.status === 'redeemed' ? '—' : inv.expires ? relTime(inv.expires, /*future*/ true) : 'never' }}
          </td>
          <td><InviteStatusChip :status="inv.status" /></td>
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
import { NIcon, NDropdown } from 'naive-ui'
import { MailOutline } from '@vicons/ionicons5'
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
}>(), {
  title: 'Invites',
  subtitle: 'This is an invite-only instance — there are no public signups.',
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
.ak-list-title { display: flex; align-items: baseline; gap: 10px; }
.ak-list-title h2 {
  margin: 0;
  font-size: var(--inator-font-section);
  font-weight: 600;
  letter-spacing: -0.3px;
  color: var(--color-text-strong, #e2e3e5);
}
.ak-list-count {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #555555);
  font-size: var(--inator-font-control);
}
.ak-list-sub {
  margin: 6px 0 0;
  font-size: var(--inator-font-control);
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
  font-size: var(--inator-font-control);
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
.ak-empty-title { font-size: var(--inator-font-section); font-weight: 600; color: var(--color-text-strong, #e2e3e5); }
.ak-empty-desc {
  margin: 0;
  max-width: 420px;
  font-size: var(--inator-font-body);
  color: var(--color-text-mute, #888888);
  line-height: 1.55;
  text-align: center;
}

.ak-table { width: 100%; border-collapse: separate; border-spacing: 0; }
.ak-table thead th {
  text-align: left;
  padding: 10px 22px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-caption);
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
  font-size: var(--inator-font-control);
}
.ak-table tbody tr:last-child td { border-bottom: none; }
.ak-table tbody tr:hover { background: rgba(255,255,255,.018); }

.ak-for { color: var(--color-text-strong, #e2e3e5); }
.ak-text { color: var(--color-text-strong, #e2e3e5); }
.ak-text-mute { color: var(--color-text-dim, #555555); }
.ak-redeemed-as {
  margin-left: 8px;
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  color: var(--color-text-dim, #555555);
  font-size: var(--inator-font-body);
}
.ak-meta { font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace; font-size: var(--inator-font-body); color: var(--color-text-mute, #888888); }
.ak-actions { text-align: right; }
.ak-row-menu {
  background: transparent;
  border: none;
  color: var(--color-text-dim, #555555);
  cursor: pointer;
  font-size: var(--inator-font-section);
  padding: 4px 8px;
  border-radius: 6px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
}
.ak-row-menu:hover { color: var(--color-text-strong, #e2e3e5); background: rgba(255,255,255,.03); }

.ak-row-sub { display: none; margin-top: 6px; }

/* Mobile: collapse Code / Created / Expires columns; the chip moves
 * inline under the note. Status + revoke menu stay visible. */
@media (max-width: 640px) {
  .ak-list-head { padding: 14px 16px; flex-wrap: wrap; }
  .ak-list-head .ak-btn-primary { font-size: var(--inator-font-body); padding: 8px 12px; }
  .ak-table thead th,
  .ak-table tbody td { padding: 10px 12px; }
  .ak-table thead th:first-child,
  .ak-table tbody td:first-child { padding-left: 16px; }
  .ak-col-code,
  .ak-col-created,
  .ak-col-expires { display: none; }
  .ak-row-sub { display: block; }
}
</style>
