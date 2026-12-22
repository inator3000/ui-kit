<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="register">
    <template v-if="slots.background" #background><slot name="background" /></template>
    <InlineNotice v-if="mode === 'closed'" tone="info" title="Registration is closed">
      {{ closedText }}
    </InlineNotice>
    <InlineNotice v-if="invitedText" class="ik-auth__invitation" tone="info">{{ invitedText }}</InlineNotice>
    <SignUpForm
      v-if="mode !== 'closed'"
      :loading="loading"
      :error="error"
      :initial-invite="initialInvite"
      :autofocus="autofocus"
      :show-invite="mode !== 'open'"
      :invitation="invitation"
      v-bind="formText"
      @submit="submit"
    />
    <template #footer>
      <slot name="footer">already have one? <RouterLink :to="loginTo">sign in</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>

<script setup lang="ts">
// The whole create-account page of an inator application:
// `AuthPageTemplate` in the register mode with the `SignUpForm` (its
// invite filled from `?invite=`), the footer's "already have one? sign
// in" linking to `loginPath`, and what happens after: an account signed
// in opens the safe `?next=` path (as `SignInPage`; it stays in the address
// through a reload and a refused code) or `homePath`; one created without a
// session goes to `loginPath` (with the same `?next=`) and says "Account created. Sign in to
// continue." (or the store's `sessionError`) as a warning toast, which the
// application's `Toaster` shows; a failure is the form's field or notice
// (`registrationError`). Attributes (`description`, `eyebrow`, `title`)
// go to the template.
//
// With `registration` (`createKitRoutes(...).registration`, backend-kit's
// `GET /auth/registration`) the page follows the instance's mode: `open`
// drops the invite field, `closed` shows `closedText` instead of the form,
// and `bootstrap` (no account yet) asks for the setup code, the
// `BOOTSTRAP_CODE` the operator set, and says the account will be the admin.
// `invite` puts the application's prefix in the placeholder. Until it
// answers, and if it fails, the page asks for an invite as before.
//
// A visitor who came with a workspace's invitation (`?next=/join/<code>`) is
// told that it opens right after, and that the account takes a code of its
// own; the field is "Account code" then. The invitation's code or link put
// there is recognised and the difference explained.
//
// Not ported: `createdMessage`, `showInvite`, `showEmail`, `requireEmail`,
// `emailHint`, `minPasswordLength`, `submitLabel`, `errorOptions`,
// `#brand` (nobody passed them).
import { computed, onMounted, ref, useSlots } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { registrationError } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import { useToast } from '../../toast'
import { invitationCode, nextPathOf } from '../../workspaces/invitation'
import type { KitRegistration } from '../../credentials/admin'
import InlineNotice from '../InlineNotice.vue'
import AuthPageTemplate from './AuthPageTemplate.vue'
import type { SignUpDetails } from './authPages'
import SignUpForm from './SignUpForm.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The application's prefix in the logo. */
  logoName: string
  /**
   * The auth store's registration: true when the new account is signed in,
   * false when it was created without a session, null when superseded.
   */
  register: (details: SignUpDetails) => ReturnType<AuthPageSessionRequest>
  /** The auth store's `sessionError`, the words of the created-but-not-signed-in toast. */
  sessionError?: string | null
  homePath?: string
  /** Where a created account without a session signs in; also the footer's link. */
  loginPath?: string
  invitePlaceholder?: string
  inviteHint?: string
  /** Focus the invite when the page is shown. */
  autofocus?: boolean
  /** The instance's registration mode (`kit.registration`); without it, invite-only. */
  registration?: () => Promise<KitRegistration>
  closedText?: string
  /** What a visitor who came with a workspace's invitation is told; for an application's own language. */
  invitationText?: string
}>(), {
  sessionError: null,
  homePath: '/',
  loginPath: '/login',
  invitePlaceholder: undefined,
  inviteHint: undefined,
  autofocus: true,
  registration: undefined,
  invitationText: 'Your invitation opens right after you create an account. The account takes a code of its own, from this server’s admin.',
  closedText: 'This instance doesn’t take new accounts right now. Ask whoever runs it.',
})

defineSlots<{
  /** Behind the page: an `AuthBackdrop` with the application's art. */
  background?(): unknown
  /** Under the form, in place of "already have one? sign in". */
  footer?(): unknown
}>()

const slots = useSlots()
const registration = ref<KitRegistration | null>(null)
const mode = computed(() => registration.value?.mode ?? 'invite')

onMounted(async () => {
  if (!props.registration) return
  try {
    registration.value = await props.registration()
  } catch {
    // The server decides at submit anyway; the invite form is the safe guess.
  }
})

const route = useRoute()
const router = useRouter()
const next = computed(() => nextPathOf(route.query.next))
const invitation = computed(() => invitationCode(next.value))
const invitedText = computed(() => {
  if (!invitation.value || mode.value === 'closed' || mode.value === 'bootstrap') return ''
  return mode.value === 'open' ? 'Your invitation opens right after you create an account.' : props.invitationText
})
const loginTo = computed(() => {
  const { path, query, hash } = router.resolve(props.loginPath)
  return { path, hash, query: next.value ? { ...query, next: next.value } : query }
})

const formText = computed(() => {
  if (mode.value === 'bootstrap') {
    return {
      inviteLabel: 'Setup code',
      explainWorkspaceCode: false,
      invitePlaceholder: '',
      inviteHint: 'This instance has no account yet. Enter the setup code (BOOTSTRAP_CODE) its operator set; this account becomes the admin.',
      badInviteMessage: 'That isn’t this instance’s setup code.',
    }
  }
  const prefix = registration.value?.invite_code_prefix
  return {
    ...(props.invitePlaceholder !== undefined
      ? { invitePlaceholder: props.invitePlaceholder }
      : prefix ? { invitePlaceholder: `${prefix}-XXXX-XXXX-XXXX` } : {}),
    // With an invitation the line above the form says where the code comes from.
    ...(invitation.value
      ? { inviteLabel: 'Account code', inviteHint: '', badInviteMessage: 'That account code doesn’t exist or has been used already.' }
      : props.inviteHint === undefined ? {} : { inviteHint: props.inviteHint }),
  }
})
const toast = useToast()
const { error, initialInvite, loading, register } = useAuthPageController({
  sessionError: () => props.sessionError,
  inviteQuery: () => route.query.invite,
})

async function submit(details: SignUpDetails) {
  await register(() => props.register(details), {
    onAuthenticated: () => router.push(next.value ?? props.homePath),
    onCreatedUnverified: (text) => {
      toast.warning(text || 'Account created. Sign in to continue.')
      return router.replace({ path: props.loginPath, query: { next: next.value ?? props.homePath } })
    },
    mapError: failure => registrationError(failure),
  })
}
</script>
