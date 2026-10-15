<!--
  TokenList.vue — compact data-dense list of API tokens.

  Renders an empty state if `tokens` is empty.

  props:
    tokens:           Token[]
    title:            string  (default 'API tokens')
    subtitle:         string  (default short blurb)
    extraColumnTitle: string  (header of the `extraColumn` slot's column)
    rowActions:       (token) => ActionMenuOption[]  (items above Revoke/Delete)

  slots:
    extraColumn { token } — one more cell per row, before Status; the column
                            only renders when this slot is given

  emits:
    create                               — user clicked "Create token"
    revoke    (token: TokenListItem)     — user clicked Revoke (active token) or
                                           Delete (expired token) in the row menu
    rowAction (key, token: TokenListItem) — user picked a `rowActions` item
-->
<template>
  <CredentialListShell
    :title="title"
    :subtitle="subtitle"
    :count="tokens.length ? `(${activeCount} active)` : ''"
    :action-label="actionLabel"
    :empty-label="emptyLabel"
    :loading-label="loadingLabel"
    :loading="loading"
    :empty="!tokens.length"
    :action-visible="canCreate"
    @action="$emit('create')"
  >
    <table class="ak-table">
      <thead>
        <tr>
          <th class="ak-col-token">Token</th>
          <th>Name</th>
          <th class="ak-col-used">Last used</th>
          <th class="ak-col-created">Created</th>
          <th v-if="$slots.extraColumn" class="ak-col-extra">{{ extraColumnTitle }}</th>
          <th class="ak-col-status">Status</th>
          <th v-if="hasActions" class="ak-col-actions"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="{ token: t, options } in rows" :key="t.id">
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
          <td v-if="$slots.extraColumn" class="ak-col-extra">
            <slot name="extraColumn" :token="t" />
          </td>
          <td class="ak-col-status"><StatusChip :status="t.status" /></td>
          <td v-if="hasActions" class="ak-actions">
            <ActionMenu
              :options="options"
              :disabled="!options.length"
              aria-label="Token actions"
              @select="key => onRowAction(key, t)"
            />
          </td>
        </tr>
      </tbody>
    </table>
  </CredentialListShell>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import ActionMenu from '../ActionMenu.vue'
import type { ActionMenuOption } from '../actionMenu'
import CredentialListShell from '../credentials/CredentialListShell.vue'
import { formatCredentialTime } from '../credentials/credentialUtils'
import type { TokenListItem } from '../credentialTypes'
import MaskedToken from './MaskedToken.vue'
import StatusChip  from './StatusChip.vue'

export type Token = TokenListItem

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
  extraColumnTitle?: string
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
  extraColumnTitle: '',
})

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'revoke', token: TokenListItem): void
  (e: 'rowAction', key: string | number, token: TokenListItem): void
}>()

defineSlots<{
  extraColumn?(props: { token: TokenListItem }): unknown
}>()

// Namespaced so an application's own `revoke` item stays its own action. It is
// the one key `rowActions` may not use; docs/branding.md says so.
const REVOKE_KEY = 'inator-token-revoke'

const activeCount = computed(() => props.tokens.filter(t => t.status === 'active').length)

const hasActions = computed(() => props.canRevoke || Boolean(props.rowActions))

function rowOptions(token: TokenListItem): ActionMenuOption[] {
  const options = [...(props.rowActions?.(token) ?? [])]
  // An expired token no longer works, but it stays in the list until it is
  // deleted; the same DELETE removes it, so the item only changes its name.
  const label = token.status === 'active' ? 'Revoke' : token.status === 'expired' ? 'Delete' : null
  if (props.canRevoke && label) {
    options.push({
      label: () => h('span', { style: { color: 'var(--color-danger, #ff8fa1)' } }, label),
      key: REVOKE_KEY,
    })
  }
  return options
}

const rows = computed(() => props.tokens.map(token => ({ token, options: rowOptions(token) })))

function onRowAction(key: string | number, token: TokenListItem) {
  if (key === REVOKE_KEY) emit('revoke', token)
  else emit('rowAction', key, token)
}

const relTime = formatCredentialTime
</script>

<style scoped>
.ak-name { width: 100%; max-width: 0; min-width: 0; overflow: hidden; color: var(--color-text-strong, #e2e3e5); font-weight: 500; }
.ak-name-content { display: flex; width: 100%; max-width: 480px; min-width: 0; flex-direction: column; align-items: flex-start; }
.ak-token-name { display: block; width: 100%; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ak-col-token,
.ak-col-used,
.ak-col-created,
.ak-col-extra,
.ak-col-status,
.ak-col-actions {
  width: 1%;
  white-space: nowrap;
}
.ak-col-used,
.ak-col-created,
.ak-col-extra,
.ak-col-status { text-align: center !important; }

@media (max-width: 900px) {
  .ak-col-created { display: none; }
}

@media (max-width: 640px) {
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
  /* The extra cell drops under the name, across the row. */
  tr:has(> .ak-col-extra) > td:not(.ak-col-extra) { padding-bottom: 4px !important; }
  .ak-col-extra {
    grid-row: 2;
    grid-column: 1 / -1;
    width: auto;
    padding-top: 0 !important;
    text-align: left !important;
    white-space: normal;
  }
}
</style>
