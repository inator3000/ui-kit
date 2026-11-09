<template>
  <CredentialListCard
    :title="title"
    :subtitle="subtitle"
    :count="invites.length ? String(invites.length) : ''"
    :action-label="actionLabel"
    :empty-label="emptyLabel"
    :loading-label="loadingLabel"
    :loading="loading"
    :empty="!invites.length"
    :action-visible="canGenerate"
    @action="emit('generate')"
  >
    <Row v-for="invite in invites" :key="invite.code" :interactive="false" class="ik-invite-row" :data-invite-code="invite.code">
      <div class="ik-credential-row__main">
        <InviteCodeChip :code="invite.code" />
        <span class="ik-credential-row__name" :class="{ 'ik-credential-row__name--muted': !invite.note }" :title="invite.note || 'unassigned'">
          {{ invite.note || 'unassigned' }}
        </span>
        <span v-if="invite.status === 'redeemed' && invite.redeemed_as" class="ik-invite-row__redeemed">→ {{ invite.redeemed_as }}</span>
      </div>
      <div class="ik-credential-row__meta">
        created {{ relTime(invite.created) }} · expires {{ invite.status === 'redeemed' ? '—' : invite.expires ? relTime(invite.expires, true) : 'never' }}
      </div>
      <template #trailing><InviteStatusChip :status="invite.status" /></template>
      <template #actions>
        <ActionMenu :options="rowOptions(invite)" variant="quiet" size="small" aria-label="Invite actions" @select="key => onRowAction(key, invite)" />
      </template>
    </Row>
  </CredentialListCard>
</template>

<script setup lang="ts">
// The invites of an instance as a card of rows (`CredentialListCard`): a
// row per invite with its code chip, the note it was made for ("unassigned"
// muted without one) and, once redeemed, the account it became; "created ·
// expires" under them in the monospace; the status chip at the row's end
// and a ⋮ `ActionMenu`: Copy code, Copy share link (with `baseUrl`, for an
// unused invite) and Revoke (red, for an unused invite when `canRevoke`).
// A copy writes the clipboard and says "Invite code copied" / "Invite link
// copied" as a toast itself (the root left the word to the application),
// then emits `copy-code` / `copy-link` for an application that wants to do
// more. `generate` from the header's button and the empty row.
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import CredentialListCard from '../credentials/CredentialListCard.vue'
import { copyWithToast } from '../credentials/clipboard'
import { buildInviteShareUrl, formatCredentialTime } from '../credentials/format'
import type { InviteListItem } from '../credentials/types'
import InviteCodeChip from './InviteCodeChip.vue'
import InviteStatusChip from './InviteStatusChip.vue'
import Row from './Row.vue'

const props = withDefaults(defineProps<{
  invites: readonly InviteListItem[]
  /** The sign-up page's origin: with it a row offers Copy share link. */
  baseUrl?: string
  title?: string
  subtitle?: string
  loading?: boolean
  actionLabel?: string
  emptyLabel?: string
  loadingLabel?: string
  canGenerate?: boolean
  canRevoke?: boolean
  copiedCodeText?: string
  copiedLinkText?: string
}>(), {
  baseUrl: '',
  title: 'Invites',
  subtitle: 'This is an invite-only instance — there are no public signups.',
  loading: false,
  actionLabel: 'New invite',
  emptyLabel: 'No invites yet.',
  loadingLabel: 'Loading invites',
  canGenerate: true,
  canRevoke: true,
  copiedCodeText: 'Invite code copied',
  copiedLinkText: 'Invite link copied',
})

const emit = defineEmits<{
  generate: []
  revoke: [invite: InviteListItem]
  /** The code was copied (and the toast shown). */
  'copy-code': [code: string]
  /** The share link was copied (and the toast shown). */
  'copy-link': [url: string]
}>()

function rowOptions(invite: InviteListItem): ActionMenuOption[] {
  const items: ActionMenuOption[] = [{ key: 'copy-code', label: 'Copy code' }]
  if (props.baseUrl && invite.status === 'unused') items.push({ key: 'copy-link', label: 'Copy share link' })
  if (props.canRevoke && invite.status === 'unused') {
    items.push({ type: 'divider', key: 'd1' }, { key: 'revoke', label: 'Revoke', tone: 'danger' })
  }
  return items
}

function relTime(value: string | null, future = false): string {
  return formatCredentialTime(value, future ? 'future' : 'past')
}

async function onRowAction(key: string | number, invite: InviteListItem) {
  if (key === 'copy-code') {
    if (await copyWithToast(invite.code, props.copiedCodeText)) emit('copy-code', invite.code)
  } else if (key === 'copy-link') {
    const url = buildInviteShareUrl(props.baseUrl, invite.code)
    if (url && await copyWithToast(url, props.copiedLinkText)) emit('copy-link', url)
  } else if (key === 'revoke') {
    emit('revoke', invite)
  }
}
</script>

<style>
.ik-invite-row__redeemed {
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono);
  font-size: 12px;
}
</style>
