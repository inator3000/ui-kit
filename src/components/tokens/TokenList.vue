<!--
  TokenList.vue — compact data-dense list of API tokens.

  Renders an empty state if `tokens` is empty.

  props:
    tokens:    Token[]
    title:     string  (default 'API tokens')
    subtitle:  string  (default short blurb)

  emits:
    create                          — user clicked "Create token"
    revoke   (token: TokenListItem) — user clicked revoke in the row menu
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
          <th class="ak-col-status">Status</th>
          <th v-if="canRevoke" class="ak-col-actions"></th>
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
          <td v-if="canRevoke" class="ak-actions">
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
  </CredentialListShell>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import ActionMenu from '../ActionMenu.vue'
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
}>(), {
  title: 'API tokens',
  subtitle: 'Long-lived bearer tokens for CLI tools, scripts, and integrations.',
  loading: false,
  actionLabel: 'Create token',
  emptyLabel: 'No API tokens yet.',
  loadingLabel: 'Loading API tokens',
  canCreate: true,
  canRevoke: true,
})

const emit = defineEmits<{
  (e: 'create'): void
  (e: 'revoke', token: TokenListItem): void
}>()

const activeCount = computed(() => props.tokens.filter(t => t.status === 'active').length)

function rowOptions(token: TokenListItem) {
  if (token.status !== 'active') return []
  return [{
    label: () => h('span', { style: { color: 'var(--color-danger, #ff8fa1)' } }, 'Revoke'),
    key: 'revoke',
  }]
}

function onRowAction(key: string | number, token: TokenListItem) {
  if (key === 'revoke') emit('revoke', token)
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
.ak-col-status,
.ak-col-actions {
  width: 1%;
  white-space: nowrap;
}
.ak-col-used,
.ak-col-created,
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
}
</style>
