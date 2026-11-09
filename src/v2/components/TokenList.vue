<template>
  <CredentialListCard
    :title="title"
    :subtitle="subtitle"
    :count="tokens.length ? `${activeCount} active` : ''"
    :action-label="actionLabel"
    :empty-label="emptyLabel"
    :loading-label="loadingLabel"
    :loading="loading"
    :empty="!tokens.length"
    :action-visible="canCreate"
    @action="emit('create')"
  >
    <Row v-for="{ token, options } in rows" :key="token.id" :interactive="false" class="ik-token-row" :data-token-id="token.id">
      <div class="ik-credential-row__main">
        <span class="ik-credential-row__name" :title="token.name">{{ token.name }}</span>
        <MaskedToken :prefix="token.prefix" :last4="token.last4" :mask="12" />
      </div>
      <div class="ik-credential-row__meta">last used {{ relTime(token.last_used) }} · created {{ relTime(token.created) }}</div>
      <div v-if="$slots.extraColumn" class="ik-credential-row__extra"><slot name="extraColumn" :token="token" /></div>
      <template #trailing><TokenStatusChip :status="token.status" /></template>
      <template v-if="options.length" #actions>
        <ActionMenu :options="options" variant="quiet" size="small" aria-label="Token actions" @select="key => onRowAction(key, token)" />
      </template>
    </Row>
  </CredentialListCard>
</template>

<script setup lang="ts">
// The API tokens of an account as a card of rows (`CredentialListCard`):
// a row per token with its name and its masked form on one line, "last
// used · created" under them in the monospace, `#extraColumn` under that
// (the root's extra table cell, here a line of the row), the status chip at
// the row's end and a ⋮ `ActionMenu` of the row's actions: `rowActions`'s
// items first, then Revoke for an active token or Delete for an expired
// one (red), when `canRevoke`. `create` from the header's button and the
// empty row; `revoke(token)` and `rowAction(key, token)` from the menu.
import { computed } from 'vue'
import CredentialListCard from '../credentials/CredentialListCard.vue'
import { formatCredentialTime } from '../credentials/format'
import type { TokenListItem } from '../credentials/types'
import ActionMenu from './ActionMenu.vue'
import type { ActionMenuOption } from './actionMenu'
import MaskedToken from './MaskedToken.vue'
import Row from './Row.vue'
import TokenStatusChip from './TokenStatusChip.vue'

const props = withDefaults(defineProps<{
  tokens: readonly TokenListItem[]
  title?: string
  subtitle?: string
  loading?: boolean
  actionLabel?: string
  emptyLabel?: string
  loadingLabel?: string
  canCreate?: boolean
  canRevoke?: boolean
  /** Items above Revoke/Delete in a row's menu; `inator-token-revoke` is the one key they may not use. */
  rowActions?: (token: TokenListItem) => readonly ActionMenuOption[]
}>(), {
  title: 'API tokens',
  subtitle: 'Long-lived bearer tokens for CLI tools, scripts, and integrations.',
  loading: false,
  actionLabel: 'Create token',
  emptyLabel: 'No API tokens yet.',
  loadingLabel: 'Loading API tokens',
  canCreate: true,
  canRevoke: true,
  rowActions: undefined,
})

const emit = defineEmits<{
  create: []
  /** Revoke (an active token) or Delete (an expired one) was picked. */
  revoke: [token: TokenListItem]
  /** One of `rowActions` was picked. */
  rowAction: [key: string | number, token: TokenListItem]
}>()

defineSlots<{
  /** One more line per row, under the meta line. */
  extraColumn?(props: { token: TokenListItem }): unknown
}>()

// Namespaced so an application's own `revoke` item stays its own action.
const REVOKE_KEY = 'inator-token-revoke'

const activeCount = computed(() => props.tokens.filter(token => token.status === 'active').length)

function rowOptions(token: TokenListItem): ActionMenuOption[] {
  const options = [...(props.rowActions?.(token) ?? [])]
  // An expired token no longer works, but it stays in the list until it is
  // deleted; the same DELETE removes it, so the item only changes its name.
  const label = token.status === 'active' ? 'Revoke' : token.status === 'expired' ? 'Delete' : null
  if (props.canRevoke && label) options.push({ key: REVOKE_KEY, label, tone: 'danger' })
  return options
}

const rows = computed(() => props.tokens.map(token => ({ token, options: rowOptions(token) })))

function onRowAction(key: string | number, token: TokenListItem) {
  if (key === REVOKE_KEY) emit('revoke', token)
  else emit('rowAction', key, token)
}

const relTime = (value: string | null) => formatCredentialTime(value)
</script>
