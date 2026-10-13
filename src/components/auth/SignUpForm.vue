<!--
  SignUpForm.vue — registration form, fields toggleable.

  props:
    loading            boolean         — disables submit + shows "Creating…"
    error              string | null   — error code/message (see Errors below)
    showInvite         boolean = true  — show invite-code field
    invitePlaceholder  string          — hint shown in the focused, empty invite field
                                         (default 'WI-XXXX-XXXX-XXXX', the shape
                                         inator-backend-kit >= 0.14.0 issues)
    inviteHint         string          — helper text under invite when no error
    showEmail          boolean = true  — show email field
    requireEmail       boolean = false — make email required (and remove "optional" hint)
    emailHint          string          — helper text under email when no error; default
                                         'Optional.' (none when requireEmail); '' hides it
    minPasswordLength  number = 6
    submitLabel        string = 'Create account'

  emits:
    submit  ({ invite, username, email, password })

  Errors:
    'bad-invite'       → pink underline on invite
    'username-taken'   → pink underline on username
    'invalid-email'    → pink underline on email
    'weak-password'    → pink underline on password
    any other string   → generic error block above submit button

  Validation:
    submit button disabled until all visible required fields are filled.
    Password must meet `minPasswordLength`.
-->
<template>
  <form class="ak-form" @submit.prevent="onSubmit">
    <FloatingField
      v-if="showInvite"
      v-model="invite"
      label="Invite code"
      mono
      :placeholder="invitePlaceholder"
      :maxlength="64"
      :invalid="error === 'bad-invite' || inviteTooLong"
      :hint="error !== 'bad-invite' ? inviteHint : undefined"
      :error="inviteError"
    />

    <FloatingField
      v-model="username"
      label="Username"
      autocomplete="username"
      :maxlength="64"
      :auto-focus="!showInvite"
      :invalid="error === 'username-taken' || usernameTooLong"
      :error="usernameError"
    />

    <FloatingField
      v-if="showEmail"
      v-model="email"
      label="Email"
      type="email"
      autocomplete="email"
      :maxlength="255"
      :invalid="error === 'invalid-email' || emailTooLong"
      :hint="error !== 'invalid-email' ? resolvedEmailHint : undefined"
      :error="emailError"
    />

    <div>
      <FloatingField
        v-model="password"
        label="Password"
        type="password"
        autocomplete="new-password"
        :maxlength="72"
        :invalid="error === 'weak-password' || passwordTooLong"
        :error="passwordError"
      />
      <PasswordStrengthMeter v-if="password" :password="password" />
    </div>

    <div v-if="genericError" class="ak-generic-error">{{ genericError }}</div>

    <ActionButton
      class="ak-form__submit"
      html-type="submit"
      :disabled="!canSubmit"
      :loading="loading"
    >
      {{ loading ? 'Creating account…' : submitLabel }}
    </ActionButton>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import ActionButton from '../ActionButton.vue'
import FloatingField from './FloatingField.vue'
import PasswordStrengthMeter from './PasswordStrengthMeter.vue'

const props = withDefaults(defineProps<{
  loading?:          boolean
  error?:            string | null
  showInvite?:       boolean
  invitePlaceholder?: string
  inviteHint?:       string
  initialInvite?:    string
  showEmail?:        boolean
  requireEmail?:     boolean
  emailHint?:        string
  minPasswordLength?: number
  submitLabel?:      string
}>(), {
  loading:           false,
  error:             null,
  showInvite:        true,
  invitePlaceholder: 'WI-XXXX-XXXX-XXXX',
  inviteHint:        'Ask whoever runs this for one — no public signups.',
  initialInvite:     '',
  showEmail:         true,
  requireEmail:      false,
  emailHint:         undefined,
  minPasswordLength: 6,
  submitLabel:       'Create account',
})

const emit = defineEmits<{
  (e: 'submit', payload: {
    invite: string
    username: string
    email: string
    password: string
  }): void
}>()

const invite   = ref(props.initialInvite)
const username = ref('')
const email    = ref('')
const password = ref('')

// No inator application offers a password reset, so the default promises
// nothing; an application that uses the address says so through emailHint.
const resolvedEmailHint = computed(() =>
  (props.emailHint ?? (props.requireEmail ? undefined : 'Optional.')) || undefined,
)

const utf8Length = (value: string) => new TextEncoder().encode(value).length
const inviteTooLong = computed(() => invite.value.length > 64)
const usernameTooLong = computed(() => username.value.length > 64)
const emailTooLong = computed(() => email.value.length > 255)
const passwordTooLong = computed(() => utf8Length(password.value) > 72)
const inviteError = computed(() => {
  if (inviteTooLong.value) return 'Invite code must be at most 64 characters.'
  if (props.error === 'bad-invite') {
    return `That invite code doesn't exist or has been used already.`
  }
  return undefined
})
const usernameError = computed(() => {
  if (usernameTooLong.value) return 'Username must be at most 64 characters.'
  if (props.error === 'username-taken') return 'Already taken — pick another.'
  return undefined
})
const emailError = computed(() => {
  if (emailTooLong.value) return 'Email must be at most 255 characters.'
  if (props.error === 'invalid-email') return 'That email looks malformed.'
  return undefined
})
const passwordError = computed(() => {
  if (passwordTooLong.value) return 'Password must be at most 72 UTF-8 bytes.'
  if (props.error === 'weak-password') {
    return `Pick something stronger — at least ${props.minPasswordLength} characters.`
  }
  return undefined
})

const canSubmit = computed(() => {
  if (props.showInvite && !invite.value) return false
  if (inviteTooLong.value) return false
  if (!username.value) return false
  if (usernameTooLong.value) return false
  if (props.showEmail && props.requireEmail && !email.value) return false
  if (emailTooLong.value) return false
  if (password.value.length < props.minPasswordLength) return false
  if (passwordTooLong.value) return false
  return true
})

const FIELD_ERRORS = ['bad-invite', 'username-taken', 'invalid-email', 'weak-password']
const genericError = computed(() =>
  props.error && !FIELD_ERRORS.includes(props.error) ? props.error : null
)

function onSubmit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', {
    invite:   invite.value,
    username: username.value,
    email:    email.value,
    password: password.value,
  })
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
