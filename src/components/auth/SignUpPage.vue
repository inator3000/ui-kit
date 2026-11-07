<!--
  SignUpPage.vue — the whole register page of an inator app: AuthPageTemplate,
  SignUpForm with the `?invite=` code filled in, the sign-in link, and what
  happens after: the home path when the account is signed in, the login page
  with a notice (a v2 warning toast, shown by the application's `Toaster`)
  when it was created but not signed in, the form's field or message on
  failure (registrationError). Attributes (logo-name, tagline, …) go to
  AuthPageTemplate.
-->
<script setup lang="ts">
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { registrationError, type AuthFormErrorOptions } from '../../api/auth-errors'
import { useAuthPageController, type AuthPageSessionRequest } from '../../api/auth-page'
import { useToast } from '../../v2/toast'
import AuthPageTemplate from './AuthPageTemplate.vue'
import type { SignUpDetails } from './authPages'
import SignUpForm from './SignUpForm.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** The app's name in the logo (AuthPageTemplate's `logo-name`). */
  logoName: string
  /**
   * The auth store's registration: true when the new account is signed in,
   * false when it was created without a session, null when superseded.
   */
  register: (details: SignUpDetails) => ReturnType<AuthPageSessionRequest>
  /** The auth store's `sessionError`, shown with the created-but-not-signed-in notice. */
  sessionError?: string | null
  homePath?: string
  /** Where a created account without a session signs in; also the footer link. */
  loginPath?: string
  /** Shown on the login page when the account was created without a session. */
  createdMessage?: string
  showInvite?: boolean
  invitePlaceholder?: string
  inviteHint?: string
  showEmail?: boolean
  requireEmail?: boolean
  emailHint?: string
  minPasswordLength?: number
  submitLabel?: string
  errorOptions?: AuthFormErrorOptions
}>(), {
  sessionError: null,
  homePath: '/',
  loginPath: '/login',
  createdMessage: 'Account created. Sign in to continue.',
  showInvite: true,
  invitePlaceholder: undefined,
  inviteHint: undefined,
  showEmail: true,
  requireEmail: false,
  emailHint: undefined,
  minPasswordLength: undefined,
  submitLabel: undefined,
  errorOptions: () => ({}),
})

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
    onCreatedUnverified: text => {
      toast.warning(text || props.createdMessage)
      return router.replace({ path: props.loginPath, query: { next: props.homePath } })
    },
    mapError: failure => registrationError(failure, props.errorOptions),
  })
}
</script>

<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" mode="register">
    <template v-if="$slots.background" #background><slot name="background" /></template>
    <template v-if="$slots.brand" #brand><slot name="brand" /></template>
    <SignUpForm
      :loading="loading"
      :error="error"
      :initial-invite="initialInvite"
      :show-invite="showInvite"
      :show-email="showEmail"
      :require-email="requireEmail"
      v-bind="{
        ...(invitePlaceholder === undefined ? {} : { invitePlaceholder }),
        ...(inviteHint === undefined ? {} : { inviteHint }),
        ...(emailHint === undefined ? {} : { emailHint }),
        ...(minPasswordLength === undefined ? {} : { minPasswordLength }),
        ...(submitLabel === undefined ? {} : { submitLabel }),
      }"
      @submit="submit"
    />
    <template #footer>
      <slot name="footer">already have one? <RouterLink :to="loginPath">sign in</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>
