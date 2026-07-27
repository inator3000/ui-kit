<!--
  SignInForm.vue — username + password sign-in form.

  props:
    loading      boolean         — disables submit + shows "Signing in…"
    error        string | null   — error code/message (see Errors below)
    submitLabel  string  = 'Sign in'

  emits:
    submit  ({ username, password })
  Errors:
    'wrong-password'        → pink underline on password, helpful copy
    'unknown-user'          → pink underline on username
    any other string        → generic error block above submit button
-->
<template>
  <form class="ak-form" @submit.prevent="onSubmit">
    <FloatingField
      v-model="username"
      label="Username"
      autocomplete="username"
      :maxlength="64"
      auto-focus
      :invalid="error === 'unknown-user' || usernameTooLong"
      :error="usernameError"
    />

    <FloatingField
      v-model="password"
      label="Password"
      type="password"
      autocomplete="current-password"
      :maxlength="72"
      :invalid="error === 'wrong-password' || passwordTooLong"
      :error="passwordError"
    />

    <div v-if="genericError" class="ak-generic-error">{{ genericError }}</div>

    <ActionButton
      class="ak-form__submit"
      html-type="submit"
      :disabled="!canSubmit"
      :loading="loading"
    >
      {{ loading ? 'Signing in…' : submitLabel }}
    </ActionButton>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import ActionButton from '../ActionButton.vue'
import FloatingField from './FloatingField.vue'

const props = withDefaults(defineProps<{
  loading?:     boolean
  error?:       string | null
  submitLabel?: string
}>(), {
  loading:     false,
  error:       null,
  submitLabel: 'Sign in',
})

const emit = defineEmits<{
  (e: 'submit', payload: { username: string; password: string }): void
}>()

const username = ref('')
const password = ref('')

const utf8Length = (value: string) => new TextEncoder().encode(value).length
const usernameTooLong = computed(() => username.value.length > 64)
const passwordTooLong = computed(() => utf8Length(password.value) > 72)
const usernameError = computed(() => {
  if (usernameTooLong.value) return 'Username must be at most 64 characters.'
  if (props.error === 'unknown-user') return 'No account with that username.'
  return undefined
})
const passwordError = computed(() => {
  if (passwordTooLong.value) return 'Password must be at most 72 UTF-8 bytes.'
  if (props.error === 'wrong-password') return 'Wrong password. Try again.'
  return undefined
})
const canSubmit = computed(() =>
  Boolean(username.value)
  && Boolean(password.value)
  && !usernameTooLong.value
  && !passwordTooLong.value
)

const FIELD_ERRORS = ['wrong-password', 'unknown-user']
const genericError = computed(() =>
  props.error && !FIELD_ERRORS.includes(props.error) ? props.error : null
)

function onSubmit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { username: username.value, password: password.value })
}
</script>

<style scoped>
.ak-form {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ak-form__submit {
  min-height: 40px;
  width: 100%;
  margin: 0;
}
.ak-generic-error {
  box-sizing: border-box;
  font-size: var(--inator-font-body);
  line-height: 1.4;
  color: #ff8fa1;
  background: color-mix(in oklab, #ff8fa1, transparent 88%);
  border: 1px solid color-mix(in oklab, #ff8fa1, transparent 70%);
  border-radius: 7px;
  padding: 9px 11px;
  display: flex;
  align-items: center;
  gap: 7px;
}
.ak-generic-error::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: #ff8fa1;
  display: inline-block;
  flex-shrink: 0;
}
</style>
