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
  <CredentialListShell
    :title="title"
    :subtitle="subtitle"
    :count="invites.length ? `(${invites.length})` : ''"
    :action-label="actionLabel"
    :empty-label="emptyLabel"
    :loading-label="loadingLabel"
    :loading="loading"
    :empty="!invites.length"
    :action-visible="canGenerate"
    @action="$emit('generate')"
  >
    <table class="ak-table">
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
  </CredentialListShell>
</template>

<script setup lang="ts">
import { h } from 'vue'
import ActionMenu from '../ActionMenu.vue'
import type { ActionMenuOption } from '../actionMenu'
import CredentialListShell from '../credentials/CredentialListShell.vue'
import {
  buildInviteShareUrl,
  formatCredentialTime,
  useCredentialClipboard,
} from '../credentials/credentialUtils'
import type { InviteListItem, InviteStatus } from '../credentialTypes'
import InviteCodeChip   from './InviteCodeChip.vue'
import InviteStatusChip from './InviteStatusChip.vue'

export type { InviteStatus }
export type Invite = InviteListItem

const props = withDefaults(defineProps<{
  invites: readonly InviteListItem[]
  baseUrl?: string
  title?: string
  subtitle?: string
  loading?: boolean
  actionLabel?: string
  emptyLabel?: string
  loadingLabel?: string
  canGenerate?: boolean
  canRevoke?: boolean
}>(), {
  title: 'Invites',
  subtitle: 'This is an invite-only instance — there are no public signups.',
  loading: false,
  actionLabel: 'New invite',
  emptyLabel: 'No invites yet.',
  loadingLabel: 'Loading invites',
  canGenerate: true,
  canRevoke: true,
})

const emit = defineEmits<{
  (e: 'generate'): void
  (e: 'revoke',    inv: InviteListItem): void
  (e: 'copy-code', code: string): void
  (e: 'copy-link', url: string): void
}>()

const { copy } = useCredentialClipboard<'code' | 'link'>()

function rowOptions(inv: InviteListItem): ActionMenuOption[] {
  const items: ActionMenuOption[] = [{ label: 'Copy code', key: 'copy-code' }]
  if (props.baseUrl && inv.status === 'unused') {
    items.push({ label: 'Copy share link', key: 'copy-link' })
  }
  if (props.canRevoke && inv.status === 'unused') {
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

function relTime(iso: string | null, future = false): string {
  return formatCredentialTime(iso, future ? 'future' : 'past')
}

function onRowAction(key: string | number, inv: InviteListItem) {
  if (key === 'copy-code') {
    void copy(inv.code, 'code')
    emit('copy-code', inv.code)
  }
  if (key === 'copy-link') {
    const url = buildInviteShareUrl(props.baseUrl ?? '', inv.code)
    if (url) {
      void copy(url, 'link')
      emit('copy-link', url)
    }
  }
  if (key === 'revoke') emit('revoke', inv)
}
</script>

<style scoped>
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
@media (max-width: 1180px) {
  .ak-for-content { gap: 8px; flex-wrap: nowrap; }
  .ak-redeemed-as { margin-left: 0; }
}

@media (max-width: 900px) {
  .ak-col-created,
  .ak-col-expires { display: none; }
}

@media (max-width: 640px) {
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
  .ak-redeemed-as { display: none; }
}
</style>
