<template>
  <Modal
    :show="show"
    title="New API token"
    subtitle="long-lived bearer credential"
    size="compact"
    :busy="loading"
    @update:show="onShow"
  >
    <form :id="formId" class="ik-credential-form" novalidate @submit.prevent="submit">
      <FormStack>
        <Field label="Name" :error="nameError">
          <TextInput ref="nameInput" v-model="name" placeholder="e.g. home-server sync" :maxlength="128" :disabled="loading" name="token-name" />
          <span class="ik-credential-form__help">you'll see this in the list — pick something memorable.</span>
        </Field>

        <Field v-if="requireCurrentPassword" :label="currentPasswordLabel" :error="passwordError">
          <TextInput
            ref="passwordInput"
            v-model="currentPassword"
            type="password"
            autocomplete="current-password"
            name="current-password"
            :disabled="loading"
          />
          <span class="ik-credential-form__help">a token outlives this session, so it asks for your password.</span>
        </Field>

        <Field v-if="scopeOptions.length" label="Access" group>
          <SegmentedPicker v-model="scope" :options="scopePickerOptions" aria-label="Token access" :disabled="loading" />
          <span v-if="scopeHelp" class="ik-credential-form__help">{{ scopeHelp }}</span>
        </Field>

        <Field label="Expires in" group>
          <SegmentedPicker v-model="expiry" :options="expiryOptions" aria-label="Token expiry" :disabled="loading" />
          <span class="ik-credential-form__help">shorter expiries are safer. you can always rotate later.</span>
        </Field>

        <InlineNotice v-if="error" tone="error" :message="error" reveal />
      </FormStack>
    </form>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="loading" #meta>creating…</template>
        <Button size="large" :disabled="loading" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" type="submit" :form="formId" :disabled="loading" :loading="loading">Create token</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Name and expiry (and, when asked, the current password and a scope) for
// a new long-lived API token, in a v2 `Modal`: a `FormStack` of `Field`s
// with a `TextInput` and two `SegmentedPicker`s, each with its help line
// under the control. Create is never disabled for what is missing: on
// submit (the button or Enter in a field) an empty or blank name says
// "Enter a name" under Name, a missing password (`requireCurrentPassword`)
// "Enter your current password" (the label's words) under its field, as the
// Field's error (role=alert, the input aria-invalid); nothing is emitted and
// the focus goes to the first of them in the form's order. Each clears as
// its field is typed into.
// Rendered while it is wanted (`v-if`), as the root's: Escape, the ×, a
// click outside and Cancel emit `close`; `submit` carries the payload. The
// dialog stays open while `loading` and cannot be dismissed then. `error`
// (the manager's `createError`: a wrong password, a refused name) is said in
// the dialog under the fields, which keep what was typed.
import { computed, nextTick, ref, useId, watch } from 'vue'
import type { CredentialExpiryPreset, TokenCreatePayload, TokenScopeOption } from '../credentials/types'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import type { SegmentOption } from './segmentedPicker'
import TextInput from './TextInput.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  loading?: boolean
  /** Ask for the current password and send it as `currentPassword`. */
  requireCurrentPassword?: boolean
  currentPasswordLabel?: string
  /**
   * Scopes to pick one from (backend-kit `token_scopes`, plus `all`); the
   * first is preselected. Empty: no picker and no `scopes` in the payload.
   */
  scopeOptions?: readonly TokenScopeOption[]
  /** Why the last create failed, said in the dialog under the fields. */
  error?: string
}>(), {
  presetExpiries: () => [
    ['7d', '7 days'],
    ['30d', '30 days'],
    ['90d', '90 days'],
    ['1y', '1 year'],
    ['never', 'never'],
  ],
  defaultExpiry: '90d',
  loading: false,
  requireCurrentPassword: false,
  currentPasswordLabel: 'Current password',
  scopeOptions: () => [],
  error: '',
})

const emit = defineEmits<{
  close: []
  submit: [payload: TokenCreatePayload]
}>()

const show = ref(true)
const formId = `ik-create-token-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const name = ref('')
const currentPassword = ref('')
const expiry = ref(props.defaultExpiry)
const scope = ref(props.scopeOptions[0]?.[0] ?? '')
const scopePickerOptions = computed<SegmentOption<string>[]>(() => props.scopeOptions.map(([value, label]) => ({ value, label })))
const scopeHelp = computed(() => props.scopeOptions.find(([value]) => value === scope.value)?.[2] ?? '')
const expiryOptions = computed<SegmentOption<string>[]>(() => props.presetExpiries.map(([value, label]) => ({ value, label })))

const nameError = ref('')
const passwordError = ref('')
const nameInput = ref<{ focus: () => void }>()
const passwordInput = ref<{ focus: () => void }>()
watch(name, () => { nameError.value = '' })
watch(currentPassword, () => { passwordError.value = '' })

function submit() {
  if (props.loading) return
  nameError.value = name.value.trim() ? '' : 'Enter a name'
  passwordError.value = props.requireCurrentPassword && !currentPassword.value ? `Enter your ${props.currentPasswordLabel.toLowerCase()}` : ''
  if (nameError.value || passwordError.value) {
    void nextTick(() => (nameError.value ? nameInput : passwordInput).value?.focus())
    return
  }
  const payload: TokenCreatePayload = { name: name.value.trim(), expiresIn: expiry.value }
  // Only when asked: a backend without the option has no such field.
  if (props.requireCurrentPassword) payload.currentPassword = currentPassword.value
  if (props.scopeOptions.length) payload.scopes = [scope.value]
  emit('submit', payload)
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
