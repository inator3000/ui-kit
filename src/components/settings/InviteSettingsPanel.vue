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
      <InviteList
        :invites="invites"
        :base-url="baseUrl"
        :title="title"
        :subtitle="subtitle"
        :action-label="generateLabel"
        :empty-label="emptyLabel"
        :loading-label="loadingLabel"
        :loading="loading"
        :can-generate="canGenerate"
        :can-revoke="canRevoke"
        @generate="actions.openCreate"
        @revoke="actions.openRevoke"
        @copy-code="emit('copy-code', $event)"
        @copy-link="emit('copy-link', $event)"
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

    <GenerateInviteModal
      v-if="canGenerate && manager.createOpen.value"
      :loading="manager.creating.value"
      @close="actions.closeCreate"
      @submit="actions.create"
    />
    <InviteRevealModal
      v-if="canGenerate && manager.reveal.value"
      :code="manager.reveal.value.code"
      :meta="revealMeta(manager.reveal.value)"
      :base-url="baseUrl"
      @close="actions.closeReveal"
    />
    <RevokeInviteModal
      v-if="canRevoke && manager.revokeTarget.value"
      :invite="manager.revokeTarget.value"
      :loading="manager.revoking.value"
      @close="actions.closeRevoke"
      @confirm="actions.revoke"
    />
  </template>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import type { InviteManager } from '../../composables/useCredentialManager'
import EmptyState from '../EmptyState.vue'
import GenerateInviteModal from '../invites/GenerateInviteModal.vue'
import InviteList from '../invites/InviteList.vue'
import InviteRevealModal from '../invites/InviteRevealModal.vue'
import RevokeInviteModal from '../invites/RevokeInviteModal.vue'
import type {
  CredentialExpiryPreset,
  InviteCreatePayload,
  InviteRevealMeta,
} from '../credentialTypes'
import InlineNotice from '../InlineNotice.vue'
import PageCard from '../PageCard.vue'
import SoftButton from '../SoftButton.vue'
import {
  createCredentialSettingsActions,
  type CredentialSettingsNoticeTone,
  type InviteSettingsCreateResult,
  type InviteSettingsLoadResult,
  type InviteSettingsRevokeResult,
} from './credentialSettings'

const props = withDefaults(defineProps<{
  manager: InviteManager
  visible?: boolean
  canGenerate?: boolean
  canRevoke?: boolean
  unavailable?: boolean | 'auto'
  baseUrl?: string
  title?: string
  subtitle?: string
  generateLabel?: string
  emptyLabel?: string
  loadingLabel?: string
  unavailableTitle?: string
  unavailableDescription?: string
  retryLabel?: string
  noticeTitle?: string
  noticeRetryLabel?: string
  noticeTone?: CredentialSettingsNoticeTone
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  presetExpiries?: readonly CredentialExpiryPreset[]
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  defaultExpiry?: string
}>(), {
  visible: true,
  canGenerate: true,
  canRevoke: true,
  unavailable: 'auto',
  title: 'Invites',
  subtitle: 'This is an invite-only instance — there are no public signups.',
  generateLabel: 'New invite',
  emptyLabel: 'No invites yet.',
  loadingLabel: 'Loading invites',
  unavailableTitle: 'Couldn’t load invites',
  unavailableDescription: '',
  retryLabel: 'Try again',
  noticeTitle: '',
  noticeRetryLabel: 'Retry',
  noticeTone: 'warning',
  defaultExpiry: '7d',
})

const emit = defineEmits<{
  loaded: [result: InviteSettingsLoadResult]
  created: [result: InviteSettingsCreateResult]
  revoked: [result: InviteSettingsRevokeResult]
  'copy-code': [code: string]
  'copy-link': [url: string]
}>()

defineSlots<{
  unavailable?(props: {
    error: string
    loading: boolean
    retry: () => Promise<InviteSettingsLoadResult | undefined>
  }): unknown
  notice?(props: {
    error: string
    loading: boolean
    retry: () => Promise<InviteSettingsLoadResult | undefined>
  }): unknown
  after?(props: { manager: InviteManager }): unknown
}>()

const invites = computed(() => props.manager.invites.value)
// The reveal says when the code stops working: the created invite's own
// `expires` (the server's lifetime), when the adapter's meta does not.
function revealMeta(reveal: { code: string, meta: InviteRevealMeta }): InviteRevealMeta {
  if (reveal.meta.expires !== undefined) return reveal.meta
  const created = invites.value.find(invite => invite.code === reveal.code)
  return created?.expires === undefined ? reveal.meta : { ...reveal.meta, expires: created.expires }
}
const loading = computed(() => props.manager.loading.value)
const loadError = computed(() => props.manager.loadError.value ?? '')
const isUnavailable = computed(() => (
  props.unavailable === 'auto'
    ? Boolean(loadError.value && invites.value.length === 0)
    : props.unavailable && invites.value.length === 0
))
const resolvedUnavailableDescription = computed(() => (
  props.unavailableDescription || loadError.value || undefined
))

const actions = createCredentialSettingsActions<
  (typeof invites.value)[number],
  InviteCreatePayload,
  InviteSettingsLoadResult,
  InviteSettingsCreateResult,
  InviteSettingsRevokeResult
>({
  manager: () => props.manager,
  visible: () => props.visible,
  canCreate: () => props.canGenerate,
  canRevoke: () => props.canRevoke,
  onLoaded: result => emit('loaded', result),
  onCreated: result => emit('created', result),
  onRevoked: result => emit('revoked', result),
})

watch(
  () => [props.manager, props.visible, props.canGenerate, props.canRevoke] as const,
  actions.dismissForbiddenState,
  { immediate: true },
)
</script>

<style scoped>
.inator-credential-settings-notice {
  margin-top: calc(-1 * var(--inator-page-section-gap, 14px) + 8px);
}
</style>
