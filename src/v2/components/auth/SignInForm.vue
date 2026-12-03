<template>
  <FormStack as="form" class="ik-auth-form" novalidate @submit.prevent="onSubmit">
    <Field floating label="Username" :error="usernameError">
      <TextInput
        ref="first"
        v-model="username"
        name="username"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        :maxlength="USERNAME_MAX"
        :aria-invalid="usernameError ? 'true' : undefined"
      />
    </Field>

    <Field floating label="Password" :error="passwordError">
      <TextInput
        v-model="password"
        type="password"
        name="password"
        autocomplete="current-password"
        :maxlength="PASSWORD_MAX_BYTES"
        revealable
        :aria-invalid="passwordError ? 'true' : undefined"
      />
    </Field>

    <InlineNotice v-if="genericError" tone="error" :message="genericError" />

    <Button class="ik-auth-form__submit" type="submit" variant="primary" size="large" :disabled="!canSubmit" :loading="loading">
      {{ loading ? 'Signing in…' : 'Sign in' }}
    </Button>
  </FormStack>
</template>

<script setup lang="ts">
// The sign-in form: Username and Password in floating `Field`s (each a
// `<label>` around its `TextInput`, the caption inside the 46px box until
// the field has the focus or a value, and naming the input), the password
// with its eye, a failure that is not about a field as an error
// `InlineNotice` over the button, and Sign in as a 40px primary `Button`
// as wide as the form, 14px apart (`FormStack`): the root's form, 160px.
// The floating label is the auth forms' alone (Misaka kept the root's look
// for them); every other v2 form has the caption over the control. Enter in either field
// submits. The button is disabled until both are filled and within
// bounds (64 characters, 72 UTF-8 bytes: what inator-backend-kit takes),
// and busy ("Signing in…", a spinner, inert) while `loading`; a submit
// while busy is ignored. The username has the focus once the form is
// shown (`autofocus`, on by default, as the root's).
//
// `error` is what `signInError` gives: `'wrong-password'` and
// `'unknown-user'` put their words under their field; any other string is
// the notice. Not ported: `submitLabel` (nobody passed it).
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import Button from '../Button.vue'
import Field from '../Field.vue'
import FormStack from '../FormStack.vue'
import InlineNotice from '../InlineNotice.vue'
import TextInput from '../TextInput.vue'
import type { SignInCredentials } from './authPages'

const props = withDefaults(defineProps<{
  loading?: boolean
  /** A field code (`'wrong-password'`, `'unknown-user'`) or the words to show. */
  error?: string | null
  /** Focus the username when the form is shown. */
  autofocus?: boolean
  /**
   * Values the fields start with (a public demo's shared account), filled
   * in when they arrive while both fields are still empty; never over what
   * the user typed.
   */
  initialCredentials?: SignInCredentials | null
}>(), {
  loading: false,
  error: null,
  autofocus: true,
  initialCredentials: null,
})

const emit = defineEmits<{
  submit: [credentials: SignInCredentials]
}>()

const USERNAME_MAX = 64
const PASSWORD_MAX_BYTES = 72
const FIELD_ERRORS = ['wrong-password', 'unknown-user']

const username = ref('')
const password = ref('')
watch(() => props.initialCredentials, (initial) => {
  if (!initial || username.value || password.value) return
  username.value = initial.username
  password.value = initial.password
}, { immediate: true })
const first = useTemplateRef<{ focus: () => void }>('first')
onMounted(() => {
  if (props.autofocus) first.value?.focus()
})

const utf8Length = (value: string) => new TextEncoder().encode(value).length
const usernameTooLong = computed(() => username.value.length > USERNAME_MAX)
const passwordTooLong = computed(() => utf8Length(password.value) > PASSWORD_MAX_BYTES)
const usernameError = computed(() => {
  if (usernameTooLong.value) return `Username must be at most ${USERNAME_MAX} characters.`
  if (props.error === 'unknown-user') return 'No account with that username.'
  return undefined
})
const passwordError = computed(() => {
  if (passwordTooLong.value) return `Password must be at most ${PASSWORD_MAX_BYTES} UTF-8 bytes.`
  if (props.error === 'wrong-password') return 'Wrong password. Try again.'
  return undefined
})
const genericError = computed(() => (props.error && !FIELD_ERRORS.includes(props.error) ? props.error : null))
const canSubmit = computed(() => Boolean(username.value && password.value) && !usernameTooLong.value && !passwordTooLong.value)

function onSubmit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { username: username.value, password: password.value })
}
</script>

<style>
.ik-auth-form__submit.ik-button {
  --ik-button-height: 40px;
  width: 100%;
}
</style>
