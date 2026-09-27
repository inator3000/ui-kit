<template>
  <SettingsSection
    v-if="visible"
    :title="title"
    :subtitle="subtitle"
    :busy="manager.submitting.value"
    padded
  >
    <FormStack
      :id="formId"
      as="form"
      class="inator-password-settings"
      novalidate
      @submit.prevent="submit"
    >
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
      <InlineNotice v-if="manager.error.value" tone="error">
        {{ manager.error.value }}
      </InlineNotice>
      <InlineNotice v-else-if="manager.changed.value" tone="info">
        {{ successMessage }}
      </InlineNotice>
    </FormStack>

    <template #footer>
      <ActionButton
        html-type="submit"
        :form="formId"
        :disabled="!manager.canSubmit.value"
        :loading="manager.submitting.value"
      >
        {{ submitLabel }}
      </ActionButton>
    </template>
  </SettingsSection>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { NInput } from 'naive-ui'
import type { PasswordChange, PasswordChangeResult } from '../../composables/usePasswordChange'
import ActionButton from '../ActionButton.vue'
import FormField from '../FormField.vue'
import FormStack from '../FormStack.vue'
import InlineNotice from '../InlineNotice.vue'
import SettingsSection from './SettingsSection.vue'

const props = withDefaults(defineProps<{
  manager: PasswordChange
  /** The signed-in username, for password managers; not shown. */
  username?: string
  visible?: boolean
  title?: string
  subtitle?: string
  currentLabel?: string
  newLabel?: string
  confirmLabel?: string
  submitLabel?: string
  mismatchMessage?: string
  successMessage?: string
}>(), {
  visible: true,
  title: 'Password',
  subtitle: 'Changing it signs out every other device. API tokens keep working; revoke any you don’t recognise.',
  currentLabel: 'Current password',
  newLabel: 'New password',
  confirmLabel: 'Confirm new password',
  submitLabel: 'Change password',
  mismatchMessage: 'The new passwords do not match.',
  successMessage: 'Password changed. Every other device has been signed out.',
})

const emit = defineEmits<{
  changed: []
  failed: [result: Extract<PasswordChangeResult, { status: 'failed' }>]
}>()

const formId = `inator-password-settings-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

async function submit(): Promise<void> {
  const result = await props.manager.submit()
  if (result.status === 'applied') emit('changed')
  else if (result.status === 'failed') emit('failed', result)
}
</script>

<style scoped>
.inator-password-settings {
  max-width: 420px;
}
</style>
