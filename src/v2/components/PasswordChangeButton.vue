<template>
  <Button v-bind="$attrs" :disabled="disabled" @click="openDialog">{{ label }}</Button>

  <Modal
    :show="open"
    :title="title"
    size="compact"
    :busy="manager.submitting.value"
    :dirty="dirty"
    @update:show="onShow"
  >
    <template #default>
      <form :id="formId" :key="opened" class="ik-password-change" novalidate @submit.prevent="submit">
        <FormStack>
          <p v-if="shownDescription" class="ik-password-change__description ik-credential-form__about">{{ shownDescription }}</p>
          <Field :label="currentLabel">
            <TextInput
              v-model="manager.currentPassword.value"
              type="password"
              autocomplete="current-password"
              name="current-password"
              :disabled="manager.submitting.value"
              revealable
              :reveal-label="revealName(currentLabel)"
            />
          </Field>
          <Field :label="newLabel">
            <TextInput
              v-model="manager.newPassword.value"
              type="password"
              autocomplete="new-password"
              name="new-password"
              :disabled="manager.submitting.value"
              revealable
              :reveal-label="revealName(newLabel)"
            />
          </Field>
          <Field :label="confirmLabel" :error="manager.mismatch.value ? mismatchMessage : undefined">
            <TextInput
              v-model="manager.confirmPassword.value"
              type="password"
              autocomplete="new-password"
              name="confirm-password"
              :disabled="manager.submitting.value"
              revealable
              :reveal-label="revealName(confirmLabel)"
            />
          </Field>
          <ToggleField
            v-if="offerTokenRevocation && !revokesTokens"
            v-model="manager.revokeApiTokens.value"
            :label="revokeTokensLabel"
            :description="revokeTokensDescription"
            :disabled="manager.submitting.value"
          />
          <InlineNotice v-if="manager.error.value" tone="error" reveal :message="manager.error.value">{{ manager.error.value }}</InlineNotice>
        </FormStack>
        <!-- Tells a password manager which saved account the change updates.
             Last in the form, so the dialog's focus lands on the first
             password field, not here. -->
        <input
          v-if="username"
          type="text"
          name="username"
          autocomplete="username"
          :value="username"
          hidden
          readonly
        >
      </form>
    </template>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="manager.submitting.value" #meta>changing…</template>
        <Button size="large" :disabled="manager.submitting.value" @click="requestClose">{{ cancelLabel }}</Button>
        <Button
          size="large"
          variant="primary"
          type="submit"
          :form="formId"
          :disabled="!manager.canSubmit.value"
          :loading="manager.submitting.value"
        >
          {{ submitLabel }}
        </Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// "Change password" for the `AccountSettingsCard`'s actions: a v2 `Button`
// that opens a `Modal` (a sheet on a phone) with the current, the new and
// the confirming password in v2 `TextInput`s, the "Also revoke all API
// tokens" switch (`offerTokenRevocation`) as a `ToggleField`, and the
// server's refusal as an `InlineNotice` inside the dialog, so what was
// typed stays to be corrected. Each password has an eye (the `TextInput`'s
// `revealable`) that shows what was typed, a toggle named after its field
// ("Show Current password": `revealLabel`). Submit stays disabled until the three
// fields are filled and the confirmation matches; a mismatch is the
// confirm field's error. Escape, the ×, a click outside and Cancel close it
// and forget what was typed, never while the request is in flight. On
// success the dialog closes and `changed` says whether API tokens went
// with it; the toast is the application's. Attributes land on the button.
import { computed, shallowRef, useId } from 'vue'
import type { PasswordChange, PasswordChanged, PasswordChangeResult } from '../composables/usePasswordChange'
import { REVOKE_TOKENS_DESCRIPTION, REVOKE_TOKENS_LABEL } from '../credentials/revokeTokens'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import TextInput from './TextInput.vue'
import ToggleField from './ToggleField.vue'
import '../styles/credential-form.css'

// Two roots (the button and its dialog): attributes belong on the button.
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
  /** The name of each field's show-password toggle; `{label}` is the field's caption. */
  revealLabel?: string
}>(), {
  username: '',
  disabled: false,
  label: 'Change password',
  title: 'Change password',
  description: undefined,
  revokesTokens: false,
  offerTokenRevocation: false,
  revokeTokensLabel: REVOKE_TOKENS_LABEL,
  revokeTokensDescription: REVOKE_TOKENS_DESCRIPTION,
  currentLabel: 'Current password',
  newLabel: 'New password',
  confirmLabel: 'Confirm new password',
  cancelLabel: 'Cancel',
  submitLabel: 'Change password',
  mismatchMessage: 'The new passwords do not match.',
  revealLabel: 'Show {label}',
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

const revealName = (label: string) => props.revealLabel.replace('{label}', label)

const dirty = computed(() => Boolean(
  props.manager.currentPassword.value || props.manager.newPassword.value || props.manager.confirmPassword.value,
) || props.manager.revokeApiTokens.value)

const formId = `ik-password-change-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const open = shallowRef(false)
// Each opening renders the fields anew, so a password shown with its eye
// last time is hidden again.
const opened = shallowRef(0)

function openDialog(): void {
  opened.value += 1
  open.value = true
}

// The Modal refuses Escape, the mask, its × and Cancel while busy, so an
// in-flight change cannot be dismissed. Nothing typed or refused survives
// into the next dialog.
function onShow(show: boolean): void {
  if (show) return
  open.value = false
  props.manager.reset()
}

async function submit(): Promise<void> {
  const result = await props.manager.submit()
  if (result.status === 'applied') {
    onShow(false)
    emit('changed', { revokedApiTokens: props.revokesTokens || result.revokedApiTokens })
  } else if (result.status === 'failed') {
    emit('failed', result)
  }
}
</script>
