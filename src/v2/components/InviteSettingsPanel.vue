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
        :code-prefix="codePrefix"
        @generate="actions.openCreate"
        @revoke="actions.openRevoke"
        @copy-code="emit('copy-code', $event)"
        @copy-link="emit('copy-link', $event)"
      />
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

    <GenerateInviteModal
      v-if="canGenerate && manager.createOpen.value"
      :preset-expiries="presetExpiries"
      :default-expiry="defaultExpiry"
      :loading="manager.creating.value"
      @close="actions.closeCreate"
      @submit="actions.create"
    />
    <InviteRevealModal
      v-if="canGenerate && manager.reveal.value"
      :code="manager.reveal.value.code"
      :meta="manager.reveal.value.meta"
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
// The whole invite lifecycle on a Settings page over an `InviteManager`:
// the `InviteList`, the generate → reveal → revoke dialogs, and the same
// recovery surfaces as the token panel (a `Card` with a compact
// `EmptyState` when the list could not load and is empty, an `InlineNotice`
// with Retry when it could not reload). `visible`, `canGenerate` and
// `canRevoke` as there. The list's copies toast on their own and the panel
// re-emits `copy-code` and `copy-link`; `loaded`, `created`, `revoked`
// carry the manager's typed result.
import { computed, watch } from 'vue'
import type { InviteManager } from '../composables/useCredentialManager'
import {
  createCredentialSettingsActions,
  type CredentialSettingsNoticeTone,
  type InviteSettingsCreateResult,
  type InviteSettingsLoadResult,
  type InviteSettingsRevokeResult,
} from '../credentials/settings'
import type { CredentialExpiryPreset, InviteCreatePayload } from '../credentials/types'
import Button from './Button.vue'
import Card from './Card.vue'
import EmptyState from './EmptyState.vue'
import GenerateInviteModal from './GenerateInviteModal.vue'
import InlineNotice from './InlineNotice.vue'
import InviteList from './InviteList.vue'
import InviteRevealModal from './InviteRevealModal.vue'
import RevokeInviteModal from './RevokeInviteModal.vue'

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
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  /** The code prefix (`THING`) for the masked code of a hashed invite. */
  codePrefix?: string
}>(), {
  visible: true,
  canGenerate: true,
  canRevoke: true,
  unavailable: 'auto',
  baseUrl: '',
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
  presetExpiries: undefined,
  defaultExpiry: '7d',
  codePrefix: '',
})

const emit = defineEmits<{
  loaded: [result: InviteSettingsLoadResult]
  created: [result: InviteSettingsCreateResult]
  revoked: [result: InviteSettingsRevokeResult]
  'copy-code': [code: string]
  'copy-link': [url: string]
}>()

defineSlots<{
  unavailable?(props: { error: string; loading: boolean; retry: () => Promise<InviteSettingsLoadResult | undefined> }): unknown
  notice?(props: { error: string; loading: boolean; retry: () => Promise<InviteSettingsLoadResult | undefined> }): unknown
  after?(props: { manager: InviteManager }): unknown
}>()

const invites = computed(() => props.manager.invites.value)
const loading = computed(() => props.manager.loading.value)
const loadError = computed(() => props.manager.loadError.value ?? '')
const isUnavailable = computed(() => (
  props.unavailable === 'auto'
    ? Boolean(loadError.value && invites.value.length === 0)
    : props.unavailable && invites.value.length === 0
))
const resolvedUnavailableDescription = computed(() => props.unavailableDescription || loadError.value || '')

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
