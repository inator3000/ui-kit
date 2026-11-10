<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="register">
    <template v-if="slots.background" #background><slot name="background" /></template>
    <SignUpForm
      :loading="loading"
      :error="error"
      :initial-invite="initialInvite"
      :autofocus="autofocus"
      v-bind="{
        ...(invitePlaceholder === undefined ? {} : { invitePlaceholder }),
        ...(inviteHint === undefined ? {} : { inviteHint }),
      }"
      @submit="submit"
    />
    <template #footer>
      <slot name="footer">already have one? <RouterLink :to="loginPath">sign in</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>

<script setup lang="ts">
// The whole create-account page of an inator application:
// `AuthPageTemplate` in the register mode with the `SignUpForm` (its
// invite filled from `?invite=`), the footer's "already have one? sign
// in" linking to `loginPath`, and what happens after: an account signed
// in opens `homePath`; one created without a session goes to `loginPath`
// (with `?next=` the home path) and says "Account created. Sign in to
// continue." (or the store's `sessionError`) as a warning toast, which the
// application's `Toaster` shows; a failure is the form's field or notice
// (`registrationError`). Attributes (`description`, `eyebrow`, `title`)
// go to the template.
//
// Not ported: `createdMessage`, `showInvite`, `showEmail`, `requireEmail`,
// `emailHint`, `minPasswordLength`, `submitLabel`, `errorOptions`,
// `#brand` (nobody passed them).
import { useSlots } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { registrationError } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import { useToast } from '../../toast'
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
}>(), {
  sessionError: null,
  homePath: '/',
  loginPath: '/login',
  invitePlaceholder: undefined,
  inviteHint: undefined,
  autofocus: true,
})

defineSlots<{
  /** Behind the page: an `AuthBackdrop` with the application's art. */
  background?(): unknown
  /** Under the form, in place of "already have one? sign in". */
  footer?(): unknown
}>()

const slots = useSlots()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { error, initialInvite, loading, register } = useAuthPageController({
  sessionError: () => props.sessionError,
  inviteQuery: () => route.query.invite,
})

async function submit(details: SignUpDetails) {
  await register(() => props.register(details), {
    onAuthenticated: () => router.push(props.homePath),
    onCreatedUnverified: (text) => {
      toast.warning(text || 'Account created. Sign in to continue.')
      return router.replace({ path: props.loginPath, query: { next: props.homePath } })
    },
    mapError: failure => registrationError(failure),
  })
}
</script>
