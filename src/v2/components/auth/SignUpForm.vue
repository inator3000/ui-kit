<template>
  <FormStack as="form" class="ik-auth-form" novalidate @submit.prevent="onSubmit">
    <div v-if="showInvite" class="ik-auth-form__field">
      <Field floating :label="inviteLabel" :error="inviteError">
        <TextInput
          ref="first"
          v-model="invite"
          name="invite"
          mono
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          :placeholder="invitePlaceholder"
          :maxlength="INVITE_MAX"
          :aria-invalid="inviteError ? 'true' : undefined"
          :aria-describedby="showInviteHint ? `${id}-invite-help` : undefined"
        />
      </Field>
      <span v-if="showInviteHint" :id="`${id}-invite-help`" class="ik-auth-form__help">{{ inviteHint }}</span>
    </div>

    <Field floating label="Username" :error="usernameError">
      <TextInput
        ref="user"
        v-model="username"
        name="username"
        autocomplete="username"
        autocapitalize="none"
        spellcheck="false"
        :maxlength="USERNAME_MAX"
        :aria-invalid="usernameError ? 'true' : undefined"
      />
    </Field>

    <div class="ik-auth-form__field">
      <Field floating label="Email" :error="emailError">
        <TextInput
          v-model="email"
          type="email"
          name="email"
          autocomplete="email"
          :maxlength="EMAIL_MAX"
          :aria-invalid="emailError ? 'true' : undefined"
          :aria-describedby="emailError ? undefined : `${id}-email-help`"
        />
      </Field>
      <span v-if="!emailError" :id="`${id}-email-help`" class="ik-auth-form__help">Optional.</span>
    </div>

    <div class="ik-auth-form__field">
      <Field floating label="Password" :error="passwordError">
        <TextInput
          v-model="password"
          type="password"
          name="new-password"
          autocomplete="new-password"
          :maxlength="PASSWORD_MAX_BYTES"
          revealable
          :aria-invalid="passwordError ? 'true' : undefined"
          :aria-describedby="showPasswordHelp ? `${id}-password-help` : undefined"
        />
      </Field>
      <PasswordStrengthMeter :password="password" class="ik-auth-form__strength" />
      <span v-if="showPasswordHelp" :id="`${id}-password-help`" class="ik-auth-form__help">At least {{ PASSWORD_MIN_LENGTH }} characters.</span>
    </div>

    <InlineNotice v-if="genericError" tone="error" :message="genericError" />

    <Button class="ik-auth-form__submit" type="submit" variant="primary" size="large" :disabled="!canSubmit" :loading="loading">
      {{ loading ? 'Creating account…' : 'Create account' }}
    </Button>
  </FormStack>
</template>

<script setup lang="ts">
// The create-account form: Invite code (monospace, `invitePlaceholder` in
// it while empty, `inviteHint` under it), Username, Email ("Optional."
// under it, as the root's), Password with its eye and the `PasswordStrengthMeter`
// under it, a failure that is not about a field as an error
// `InlineNotice`, and Create account as a 40px primary `Button` as wide as
// the form; floating `Field`s 14px apart (`FormStack`), each a `<label>`
// around its `TextInput` with the caption inside the box (the invite's
// placeholder shows once it has moved up). A help line stands 5px under
// its box (13px), the meter 8px. The help lines and the meter stand under the field's label,
// not in it, so they describe the input (`aria-describedby`) instead of
// adding to its name. Enter submits. The button is disabled until the invite, the
// username and a password of `PASSWORD_MIN_LENGTH` (6) are there and
// everything is within bounds (64, 64, 255 characters, 72 UTF-8 bytes);
// while the password is shorter the meter says "too short" and a line
// under it how long it must be. Busy ("Creating account…") while
// `loading`; a submit while busy is ignored. `initialInvite` fills the
// invite (the page's `?invite=`); the invite has the focus on show.
//
// `error` is what `registrationError` gives: `'bad-invite'`,
// `'username-taken'`, `'invalid-email'`, `'weak-password'` put their words
// under their field (in place of its help line); any other string is the
// notice. `showInvite: false` drops the invite (open registration, where
// the details carry `invite: ''`); `inviteLabel` and `badInviteMessage`
// rename it ("Setup code" for the first account). A workspace's code or link
// in it is told by its looks and the difference explained under the field;
// the invitation the visitor came with (`invitation`), or any `/join/` link,
// is not sent. Not ported: `showEmail`,
// `requireEmail`, `emailHint`, `minPasswordLength`, `submitLabel` (nobody
// passed them but `show-email`, which was the default): an optional email
// is every application's form.
import { computed, nextTick, onMounted, ref, useId, useTemplateRef, watch } from 'vue'
import { PASSWORD_MIN_LENGTH } from '../../composables/usePasswordStrength'
import Button from '../Button.vue'
import Field from '../Field.vue'
import FormStack from '../FormStack.vue'
import InlineNotice from '../InlineNotice.vue'
import TextInput from '../TextInput.vue'
import { workspaceCodeIn } from '../../workspaces/invitation'
import type { SignUpDetails } from './authPages'
import PasswordStrengthMeter from './PasswordStrengthMeter.vue'

const props = withDefaults(defineProps<{
  loading?: boolean
  /** A field code (`'bad-invite'`, `'username-taken'`, `'invalid-email'`, `'weak-password'`) or the words to show. */
  error?: string | null
  /** The invite to start with: the page's `?invite=`. */
  initialInvite?: string
  /** In the empty invite field; the shape inator-backend-kit ≥ 0.14.0 issues. */
  invitePlaceholder?: string
  /** Under the invite field while it has no error. */
  inviteHint?: string
  /** Focus the invite when the form is shown. */
  autofocus?: boolean
  /** `false`: no invite field (open registration); the details carry `invite: ''`. */
  showInvite?: boolean
  /** The invite field's name: "Setup code" for the first account. */
  inviteLabel?: string
  /** Under the invite field for a `'bad-invite'` error. */
  badInviteMessage?: string
  /** The code of the workspace invitation the visitor came with, if any. */
  invitation?: string | null
  /** Under the invite field when a workspace's code or link is in it; by default the kit explains the difference. */
  workspaceCodeMessage?: string
  /** `false`: the field takes no invite but a code of any look (the first account's setup code), and nothing is explained. */
  explainWorkspaceCode?: boolean
}>(), {
  loading: false,
  error: null,
  initialInvite: '',
  invitePlaceholder: 'WI-XXXX-XXXX-XXXX',
  inviteHint: 'Ask whoever runs this for one — no public signups.',
  autofocus: true,
  showInvite: true,
  inviteLabel: 'Invite code',
  badInviteMessage: 'That invite code doesn\'t exist or has been used already.',
  invitation: null,
  workspaceCodeMessage: undefined,
  explainWorkspaceCode: true,
})

const emit = defineEmits<{
  submit: [details: SignUpDetails]
}>()

const INVITE_MAX = 64
const USERNAME_MAX = 64
const EMAIL_MAX = 255
const PASSWORD_MAX_BYTES = 72
const FIELD_ERRORS = ['bad-invite', 'username-taken', 'invalid-email', 'weak-password']

const invite = ref(props.initialInvite)
const username = ref('')
const email = ref('')
const password = ref('')
const first = useTemplateRef<{ focus: () => void }>('first')
const user = useTemplateRef<{ focus: () => void }>('user')
// Open registration may be known only after the invite took the focus: the
// field goes, and the focus goes on to the username instead of the page.
watch(() => props.showInvite, async (shown) => {
  if (shown || !props.autofocus) return
  await nextTick()
  if (!document.activeElement || document.activeElement === document.body) user.value?.focus()
})
onMounted(() => {
  if (props.autofocus) (first.value ?? user.value)?.focus()
})

const utf8Length = (value: string) => new TextEncoder().encode(value).length
const inviteTooLong = computed(() => invite.value.length > INVITE_MAX)
const usernameTooLong = computed(() => username.value.length > USERNAME_MAX)
const emailTooLong = computed(() => email.value.length > EMAIL_MAX)
const passwordTooLong = computed(() => utf8Length(password.value) > PASSWORD_MAX_BYTES)
const passwordShort = computed(() => password.value.length < PASSWORD_MIN_LENGTH)
const id = useId()
const showInviteHint = computed(() => Boolean(props.inviteHint) && !inviteError.value)
const showPasswordHelp = computed(() => Boolean(password.value) && passwordShort.value && !passwordError.value)

const workspaceCode = computed(() => (
  props.showInvite && props.explainWorkspaceCode ? workspaceCodeIn(invite.value, props.invitation) : null
))
const inviteError = computed(() => {
  if (workspaceCode.value) {
    return props.workspaceCodeMessage ?? `This opens a workspace, it does not make an account. Ask this server’s admin for an account code; ${props.invitation ? 'your invitation opens once you have one.' : 'open the invitation’s link when you have one.'}`
  }
  if (inviteTooLong.value) return `Invite code must be at most ${INVITE_MAX} characters.`
  if (props.error === 'bad-invite') return props.badInviteMessage
  return undefined
})
const usernameError = computed(() => {
  if (usernameTooLong.value) return `Username must be at most ${USERNAME_MAX} characters.`
  if (props.error === 'username-taken') return 'Already taken — pick another.'
  return undefined
})
const emailError = computed(() => {
  if (emailTooLong.value) return `Email must be at most ${EMAIL_MAX} characters.`
  if (props.error === 'invalid-email') return 'That email looks malformed.'
  return undefined
})
const passwordError = computed(() => {
  if (passwordTooLong.value) return `Password must be at most ${PASSWORD_MAX_BYTES} UTF-8 bytes.`
  if (props.error === 'weak-password') return `Pick something stronger — at least ${PASSWORD_MIN_LENGTH} characters.`
  return undefined
})
const genericError = computed(() => (props.error && !FIELD_ERRORS.includes(props.error) ? props.error : null))

const canSubmit = computed(() =>
  Boolean((invite.value || !props.showInvite) && username.value)
  && !passwordShort.value
  && !inviteTooLong.value
  && workspaceCode.value !== 'sure'
  && !usernameTooLong.value
  && !emailTooLong.value
  && !passwordTooLong.value,
)

function onSubmit() {
  if (!canSubmit.value || props.loading) return
  emit('submit', { invite: props.showInvite ? invite.value : '', username: username.value, email: email.value, password: password.value })
}
</script>

<style>
.ik-auth-form__submit.ik-button {
  --ik-button-height: 40px;
  width: 100%;
}

/* A field and what stands under it outside its label (so it is not part
   of the input's name): the strength meter 8px under, a help line 5px,
   as the root's. */
.ik-auth-form__field {
  display: grid;
  gap: 5px;
  min-width: 0;
}

.ik-auth-form__strength { margin-top: 3px; }

/* A field's help line, under its box: the caption's muted colour, 13px as
   a floating field's error. */
.ik-auth-form__help {
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.4;
}
</style>
