<!-- "Change password" action for AccountSettingsCard; the form is a modal. -->
<template>
  <SoftButton v-bind="$attrs" :disabled="disabled" @click="openDialog">{{ label }}</SoftButton>

  <ModalCard
    v-if="open"
    :show="true"
    :title="title"
    size="compact"
    :auto-focus="false"
    :busy="manager.submitting.value"
    @update:show="onShow"
  >
    <form
      :id="formId"
      class="ak-password-change"
      novalidate
      @submit.prevent="submit"
    >
      <p v-if="shownDescription" class="ak-password-change__description">{{ shownDescription }}</p>
      <!-- Tells a password manager which saved account the change updates. -->
      <input
        v-if="username"
        type="text"
        name="username"
        autocomplete="username"
        :value="username"
        hidden
        readonly
      >
      <!-- An empty placeholder keeps naive-ui's "Please Input" out of the
           fields and their accessible names; the labels say it all. -->
      <FormField :label="currentLabel">
        <n-input
          v-model:value="manager.currentPassword.value"
          type="password"
          placeholder=""
          show-password-on="click"
          ref="currentInput"
          :input-props="{ autocomplete: 'current-password', name: 'current-password' }"
          :disabled="manager.submitting.value"
        />
      </FormField>
      <FormField :label="newLabel">
        <n-input
          v-model:value="manager.newPassword.value"
          type="password"
          placeholder=""
          show-password-on="click"
          :input-props="{ autocomplete: 'new-password', name: 'new-password' }"
          :disabled="manager.submitting.value"
        />
      </FormField>
      <FormField
        :label="confirmLabel"
        :error="manager.mismatch.value ? mismatchMessage : undefined"
      >
        <n-input
          v-model:value="manager.confirmPassword.value"
          type="password"
          placeholder=""
          show-password-on="click"
          :input-props="{ autocomplete: 'new-password', name: 'confirm-password' }"
          :disabled="manager.submitting.value"
        />
      </FormField>
      <!-- ToggleField's framed row around a native switch (the kit's
           .inator-switch): naive's NSwitch would enter the initial bundle of
           every app that renders this button. The whole row is the label; the
           switch is named by the label line alone. -->
      <label
        v-if="offerTokenRevocation && !revokesTokens"
        class="inator-toggle-field ak-password-change__revoke"
      >
        <span class="inator-toggle-field__copy">
          <span :id="revokeLabelId" class="inator-toggle-field__label">{{ revokeTokensLabel }}</span>
          <span
            v-if="revokeTokensDescription"
            :id="revokeDescriptionId"
            class="inator-toggle-field__description"
          >{{ revokeTokensDescription }}</span>
        </span>
        <input
          v-model="manager.revokeApiTokens.value"
          class="inator-switch"
          type="checkbox"
          role="switch"
          name="revoke-api-tokens"
          :aria-labelledby="revokeLabelId"
          :aria-describedby="revokeTokensDescription ? revokeDescriptionId : undefined"
          :disabled="manager.submitting.value"
        >
      </label>
      <InlineNotice v-if="manager.error.value" tone="error">
        {{ manager.error.value }}
      </InlineNotice>
    </form>

    <template #footer>
      <ModalFooter>
        <template #meta><template v-if="manager.submitting.value">changing…</template><span v-else class="inator-keyboard-hint">esc to close</span></template>
        <SoftButton :disabled="manager.submitting.value" @click="closeDialog">
          {{ cancelLabel }}
        </SoftButton>
        <ActionButton
          html-type="submit"
          :form="formId"
          :disabled="!manager.canSubmit.value"
          :loading="manager.submitting.value"
        >
          {{ submitLabel }}
        </ActionButton>
      </ModalFooter>
    </template>
  </ModalCard>
</template>

<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue'
import { NInput, type InputInst } from 'naive-ui'
import type { PasswordChange, PasswordChanged, PasswordChangeResult } from '../../composables/usePasswordChange'
import ActionButton from '../ActionButton.vue'
import FormField from '../FormField.vue'
import InlineNotice from '../InlineNotice.vue'
import ModalCard from '../ModalCard.vue'
import ModalFooter from '../ModalFooter.vue'
import SoftButton from '../SoftButton.vue'

// Two roots (the button and its modal): attributes belong on the button.
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  manager: PasswordChange
  /** The signed-in username, for password managers; not shown. */
  username?: string
  disabled?: boolean
  label?: string
  title?: string
  /**
   * Text under the title, used as given. Default: other devices are signed
   * out, plus what happens to API tokens: with `revokesTokens` that they are
   * revoked, without the switch that they keep working. With
   * `offerTokenRevocation` the default is only "Other devices will be signed
   * out." and does not change with the switch, which says the rest.
   */
  description?: string
  /**
   * The backend also revokes every API token on a password change (backend-kit
   * `create_auth_bundle(..., token_revoked_on_password_change=True)`); the
   * default description says so instead of "API tokens keep working".
   */
  revokesTokens?: boolean
  /**
   * Offer an "Also revoke all API tokens" switch, off by default, that sends
   * `revoke_api_tokens` with the change. Needs backend-kit 0.16.0 or newer,
   * which honours the field; an older one ignores it and keeps the tokens.
   * Not shown with `revokesTokens`, where every change revokes them.
   */
  offerTokenRevocation?: boolean
  revokeTokensLabel?: string
  /** The line under the switch's label: what turning it on breaks. */
  revokeTokensDescription?: string
  currentLabel?: string
  newLabel?: string
  confirmLabel?: string
  cancelLabel?: string
  submitLabel?: string
  mismatchMessage?: string
}>(), {
  username: '',
  disabled: false,
  label: 'Change password',
  title: 'Change password',
  description: undefined,
  revokesTokens: false,
  offerTokenRevocation: false,
  revokeTokensLabel: 'Also revoke all API tokens',
  revokeTokensDescription: 'Scripts and integrations that use them stop working.',
  currentLabel: 'Current password',
  newLabel: 'New password',
  confirmLabel: 'Confirm new password',
  cancelLabel: 'Cancel',
  submitLabel: 'Change password',
  mismatchMessage: 'The new passwords do not match.',
})

const emit = defineEmits<{
  /**
   * `revokedApiTokens`: true with `revokesTokens`, else whether the "Also
   * revoke all API tokens" switch was on. The switch is off again by now.
   */
  changed: [change: PasswordChanged]
  failed: [result: Extract<PasswordChangeResult, { status: 'failed' }>]
}>()

const shownDescription = computed(() => {
  if (props.description !== undefined) return props.description
  if (props.revokesTokens) return 'Other devices will be signed out and every API token will be revoked.'
  // The switch says what happens to API tokens: text that changed with it
  // would jump while the user decides.
  if (props.offerTokenRevocation) return 'Other devices will be signed out.'
  return 'Other devices will be signed out. API tokens keep working; revoke any you don’t recognise.'
})

const formId = `inator-password-change-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const revokeLabelId = `${formId}-revoke-label`
const revokeDescriptionId = `${formId}-revoke-description`
const open = shallowRef(false)
const currentInput = useTemplateRef<InputInst>('currentInput')

async function openDialog(): Promise<void> {
  open.value = true
  // The autofocus attribute is honoured once per page load, not per dialog.
  await nextTick()
  currentInput.value?.focus()
}

// ModalCard ignores Esc, the mask and its close button while busy, and
// Cancel is disabled, so an in-flight change cannot be dismissed.
function closeDialog(): void {
  open.value = false
  // Nothing typed or refused survives into the next dialog.
  props.manager.reset()
}

function onShow(show: boolean): void {
  if (!show) closeDialog()
}

async function submit(): Promise<void> {
  const result = await props.manager.submit()
  if (result.status === 'applied') {
    closeDialog()
    emit('changed', { revokedApiTokens: props.revokesTokens || result.revokedApiTokens })
  } else if (result.status === 'failed') {
    emit('failed', result)
  }
}
</script>

<style scoped>
.ak-password-change {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ak-password-change__revoke {
  cursor: pointer;
}

.ak-password-change__revoke:has(input:disabled) {
  cursor: not-allowed;
}

.ak-password-change__revoke .inator-toggle-field__label,
.ak-password-change__revoke .inator-toggle-field__description {
  display: block;
}

.ak-password-change__description {
  margin: 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
  line-height: 1.45;
}
</style>
