<template>
  <template v-if="visible">
    <slot
      v-if="isUnavailable"
      name="unavailable"
      :error="loadError"
      :loading="loading"
      :retry="actions.reload"
    >
      <PageCard>
        <EmptyState
          size="compact"
          :title="unavailableTitle"
          :description="resolvedUnavailableDescription"
        >
          <template #actions>
            <SoftButton :disabled="loading" @click="actions.reload">
              {{ retryLabel }}
            </SoftButton>
          </template>
        </EmptyState>
      </PageCard>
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
      />
      <slot
        v-if="loadError"
        name="notice"
        :error="loadError"
        :loading="loading"
        :retry="actions.reload"
      >
        <InlineNotice
          class="inator-credential-settings-notice"
          :tone="noticeTone"
        >
          <strong v-if="noticeTitle">{{ noticeTitle }}: </strong>{{ loadError }}
          <template #action>
            <SoftButton size="tiny" :disabled="loading" @click="actions.reload">
              {{ noticeRetryLabel }}
            </SoftButton>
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
        <slot
          name="quickStart"
          :token="manager.reveal.value.token"
          :meta="manager.reveal.value.meta"
        />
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
import { computed, watch } from 'vue'
import type { TokenManager } from '../../composables/useCredentialManager'
import CreateTokenModal from '../tokens/CreateTokenModal.vue'
import RevokeTokenModal from '../tokens/RevokeTokenModal.vue'
import TokenList from '../tokens/TokenList.vue'
import TokenRevealModal from '../tokens/TokenRevealModal.vue'
import type {
  CredentialExpiryPreset,
  TokenCreatePayload,
  TokenRevealMeta,
  TokenScopeOption,
} from '../credentialTypes'
import EmptyState from '../EmptyState.vue'
import InlineNotice from '../InlineNotice.vue'
import PageCard from '../PageCard.vue'
import SoftButton from '../SoftButton.vue'
import {
  createCredentialSettingsActions,
  type CredentialSettingsNoticeTone,
  type TokenSettingsCreateResult,
  type TokenSettingsLoadResult,
  type TokenSettingsRevokeResult,
} from './credentialSettings'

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
  defaultExpiry: '90d',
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
  unavailable?(props: {
    error: string
    loading: boolean
    retry: () => Promise<TokenSettingsLoadResult | undefined>
  }): unknown
  notice?(props: {
    error: string
    loading: boolean
    retry: () => Promise<TokenSettingsLoadResult | undefined>
  }): unknown
  quickStart?(props: { token: string; meta: TokenRevealMeta }): unknown
  after?(props: { manager: TokenManager }): unknown
}>()

const tokens = computed(() => props.manager.tokens.value)
const loading = computed(() => props.manager.loading.value)
const loadError = computed(() => props.manager.loadError.value ?? '')
const isUnavailable = computed(() => (
  props.unavailable === 'auto'
    ? Boolean(loadError.value && tokens.value.length === 0)
    : props.unavailable && tokens.value.length === 0
))
const resolvedUnavailableDescription = computed(() => (
  props.unavailableDescription || loadError.value || undefined
))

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

<style scoped>
.inator-credential-settings-notice {
  margin-top: calc(-1 * var(--inator-page-section-gap, 14px) + 8px);
}
</style>
