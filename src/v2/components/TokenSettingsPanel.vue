<template>
  <template v-if="visible">
    <slot v-if="isUnavailable" name="unavailable" :error="loadError" :loading="loading" :retry="actions.reload">
      <Card>
        <EmptyState compact :title="unavailableTitle" :description="resolvedUnavailableDescription">
          <template #actions>
            <Button :disabled="loading" @click="actions.reload">{{ retryLabel }}</Button>
          </template>
        </EmptyState>
      </Card>
    </slot>

    <template v-else>
      <TokenList
        :tokens="tokens"
        :title="title"
        :subtitle="subtitle"
        :action-label="createLabel"
        :empty-label="emptyLabel"
        :loading-label="loadingLabel"
        :loading="loading"
        :can-create="canCreate"
        :can-revoke="canRevoke"
        @create="actions.openCreate"
        @revoke="actions.openRevoke"
      >
        <template v-if="$slots.extraColumn" #extraColumn="{ token }">
          <slot name="extraColumn" :token="token" />
        </template>
      </TokenList>
      <slot v-if="loadError" name="notice" :error="loadError" :loading="loading" :retry="actions.reload">
        <InlineNotice :tone="noticeTone" :title="noticeTitle || undefined">
          {{ loadError }}
          <template #actions>
            <Button size="small" :disabled="loading" @click="actions.reload">{{ noticeRetryLabel }}</Button>
          </template>
        </InlineNotice>
      </slot>
    </template>

    <slot name="after" :manager="manager" />

    <CreateTokenModal
      v-if="canCreate && manager.createOpen.value"
      :preset-expiries="presetExpiries"
      :default-expiry="defaultExpiry"
      :loading="manager.creating.value"
      :require-current-password="requireCurrentPassword"
      :current-password-label="currentPasswordLabel"
      :scope-options="scopeOptions"
      @close="actions.closeCreate"
      @submit="actions.create"
    />
    <TokenRevealModal
      v-if="canCreate && manager.reveal.value"
      :token="manager.reveal.value.token"
      :meta="manager.reveal.value.meta"
      :base-url="baseUrl"
      @close="actions.closeReveal"
    >
      <template v-if="$slots.quickStart" #quickStart>
        <slot name="quickStart" :token="manager.reveal.value.token" :meta="manager.reveal.value.meta" />
      </template>
    </TokenRevealModal>
    <RevokeTokenModal
      v-if="canRevoke && manager.revokeTarget.value"
      :token="manager.revokeTarget.value"
      :loading="manager.revoking.value"
      :confirm-word="revokeConfirmWord"
      :delete-confirm-word="deleteConfirmWord"
      @close="actions.closeRevoke"
      @confirm="actions.revoke"
    />
  </template>
</template>

<script setup lang="ts">
// The whole API-token lifecycle on a Settings page over a `TokenManager`:
// the `TokenList`, the create → reveal → revoke dialogs, and the recovery
// surfaces: a `Card` with a compact `EmptyState` and Try again when the
// list could not load and is empty (`unavailable`), an `InlineNotice` with
// Retry when it could not reload (`#notice`). `visible` omits the whole
// capability, `canCreate` and `canRevoke` gate the mutations and close
// their dialogs when taken away. The host loads the manager; the panel
// only retries, and emits `loaded`, `created`, `revoked` with the manager's
// typed result (the toasts are the application's).
import { computed, watch } from 'vue'
import type { TokenManager } from '../composables/useCredentialManager'
import {
  createCredentialSettingsActions,
  type CredentialSettingsNoticeTone,
  type TokenSettingsCreateResult,
  type TokenSettingsLoadResult,
  type TokenSettingsRevokeResult,
} from '../credentials/settings'
import type { CredentialExpiryPreset, TokenCreatePayload, TokenListItem, TokenRevealMeta, TokenScopeOption } from '../credentials/types'
import Button from './Button.vue'
import Card from './Card.vue'
import CreateTokenModal from './CreateTokenModal.vue'
import EmptyState from './EmptyState.vue'
import InlineNotice from './InlineNotice.vue'
import RevokeTokenModal from './RevokeTokenModal.vue'
import TokenList from './TokenList.vue'
import TokenRevealModal from './TokenRevealModal.vue'

const props = withDefaults(defineProps<{
  manager: TokenManager
  visible?: boolean
  canCreate?: boolean
  canRevoke?: boolean
  unavailable?: boolean | 'auto'
  title?: string
  subtitle?: string
  createLabel?: string
  emptyLabel?: string
  loadingLabel?: string
  unavailableTitle?: string
  unavailableDescription?: string
  retryLabel?: string
  noticeTitle?: string
  noticeRetryLabel?: string
  noticeTone?: CredentialSettingsNoticeTone
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  baseUrl?: string
  revokeConfirmWord?: string
  /** What the user types to delete an expired token. */
  deleteConfirmWord?: string
  /**
   * Ask for the current password when creating a token, for a backend built
   * with backend-kit `create_auth_bundle(token_requires_password=True)`.
   */
  requireCurrentPassword?: boolean
  currentPasswordLabel?: string
  /** Scopes the create dialog offers, for backend-kit `token_scopes`. */
  scopeOptions?: readonly TokenScopeOption[]
}>(), {
  visible: true,
  canCreate: true,
  canRevoke: true,
  unavailable: 'auto',
  title: 'API tokens',
  subtitle: 'Long-lived bearer tokens for CLI tools, scripts, and integrations.',
  createLabel: 'Create token',
  emptyLabel: 'No API tokens yet.',
  loadingLabel: 'Loading API tokens',
  unavailableTitle: 'Couldn’t load API tokens',
  unavailableDescription: '',
  retryLabel: 'Try again',
  noticeTitle: '',
  noticeRetryLabel: 'Retry',
  noticeTone: 'warning',
  presetExpiries: undefined,
  defaultExpiry: '90d',
  baseUrl: '',
  revokeConfirmWord: 'revoke',
  deleteConfirmWord: 'delete',
  requireCurrentPassword: false,
  currentPasswordLabel: 'Current password',
  scopeOptions: () => [],
})

const emit = defineEmits<{
  loaded: [result: TokenSettingsLoadResult]
  created: [result: TokenSettingsCreateResult]
  revoked: [result: TokenSettingsRevokeResult]
}>()

defineSlots<{
  unavailable?(props: { error: string; loading: boolean; retry: () => Promise<TokenSettingsLoadResult | undefined> }): unknown
  notice?(props: { error: string; loading: boolean; retry: () => Promise<TokenSettingsLoadResult | undefined> }): unknown
  quickStart?(props: { token: string; meta: TokenRevealMeta }): unknown
  after?(props: { manager: TokenManager }): unknown
  /** One more line per token row, under its meta line (`TokenList`'s): the workspace it acts in. */
  extraColumn?(props: { token: TokenListItem }): unknown
}>()

const tokens = computed(() => props.manager.tokens.value)
const loading = computed(() => props.manager.loading.value)
const loadError = computed(() => props.manager.loadError.value ?? '')
const isUnavailable = computed(() => (
  props.unavailable === 'auto'
    ? Boolean(loadError.value && tokens.value.length === 0)
    : props.unavailable && tokens.value.length === 0
))
const resolvedUnavailableDescription = computed(() => props.unavailableDescription || loadError.value || '')

const actions = createCredentialSettingsActions<
  (typeof tokens.value)[number],
  TokenCreatePayload,
  TokenSettingsLoadResult,
  TokenSettingsCreateResult,
  TokenSettingsRevokeResult
>({
  manager: () => props.manager,
  visible: () => props.visible,
  canCreate: () => props.canCreate,
  canRevoke: () => props.canRevoke,
  onLoaded: result => emit('loaded', result),
  onCreated: result => emit('created', result),
  onRevoked: result => emit('revoked', result),
})

watch(
  () => [props.manager, props.visible, props.canCreate, props.canRevoke] as const,
  actions.dismissForbiddenState,
  { immediate: true },
)
</script>
