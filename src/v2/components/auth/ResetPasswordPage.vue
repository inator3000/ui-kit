<template>
  <AuthPageTemplate v-bind="$attrs" :logo-name="logoName" eyebrow="reset password" title="Choose a new password">
    <template v-if="slots.background" #background><slot name="background" /></template>
    <FormStack as="form" class="ik-auth-form" novalidate @submit.prevent="submit">
      <Field v-if="!codeFromLink" floating label="Reset code" :error="codeError">
        <TextInput v-model="code" name="reset-code" mono autocomplete="off" spellcheck="false" :maxlength="128" />
      </Field>
      <div class="ik-auth-form__field">
        <Field floating label="New password" :error="passwordError">
          <TextInput
            ref="first"
            v-model="password"
            type="password"
            name="new-password"
            autocomplete="new-password"
            :maxlength="72"
            revealable
            :aria-invalid="passwordError ? 'true' : undefined"
          />
        </Field>
        <PasswordStrengthMeter :password="password" class="ik-auth-form__strength" />
        <span v-if="!passwordError" class="ik-auth-form__help">At least {{ PASSWORD_MIN_LENGTH }} characters.</span>
      </div>
      <InlineNotice v-if="codeFromLink && codeError" tone="error" :message="codeError" />
      <InlineNotice v-if="genericError" tone="error" :message="genericError" />
      <Button class="ik-auth-form__submit" type="submit" variant="primary" size="large" :disabled="!canSubmit" :loading="loading">
        {{ loading ? 'Saving…' : 'Set password' }}
      </Button>
    </FormStack>
    <template #footer>
      <slot name="footer"><RouterLink :to="loginPath">back to sign in</RouterLink></slot>
    </template>
  </AuthPageTemplate>
</template>

<script setup lang="ts">
// The page a password-reset link opens (`/reset-password?code=…`, from an
// admin's Settings → Instance → Users → Reset password): the new password with
// its strength meter, and the code field only when the link carried none.
// The code leaves the address bar as soon as the page has read it.
// `resetPassword` is `createKitRoutes(...).resetPassword` (backend-kit's
// `POST /auth/password-reset`). Done, it goes to `loginPath` and says
// "Password set. Sign in with it." as a toast. A used, wrong or expired
// code says so; a weak password says so under the field.
import { computed, onMounted, ref, useSlots, useTemplateRef } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { apiErrorCode, requestFailureMessage } from '../../api/errors'
import { PASSWORD_MIN_LENGTH } from '../../composables/usePasswordStrength'
import { useToast } from '../../toast'
import Button from '../Button.vue'
import Field from '../Field.vue'
import FormStack from '../FormStack.vue'
import InlineNotice from '../InlineNotice.vue'
import TextInput from '../TextInput.vue'
import AuthPageTemplate from './AuthPageTemplate.vue'
import PasswordStrengthMeter from './PasswordStrengthMeter.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  logoName: string
  resetPassword: (payload: { code: string, newPassword: string }) => Promise<unknown>
  loginPath?: string
}>(), { loginPath: '/login' })

defineSlots<{
  background?(): unknown
  footer?(): unknown
}>()

const slots = useSlots()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const linkCode = typeof route.query.code === 'string' ? route.query.code : ''
const codeFromLink = Boolean(linkCode)
const code = ref(linkCode)
const password = ref('')
const loading = ref(false)
const failure = ref<'code' | 'password' | string | null>(null)
const first = useTemplateRef<{ focus: () => void }>('first')
onMounted(() => {
  first.value?.focus()
  // The code is a credential: off the address bar, the history entry and
  // any Referer once it is read.
  if (codeFromLink) {
    const { code: _code, ...query } = route.query
    void router.replace({ query, hash: route.hash })
  }
})

const passwordShort = computed(() => password.value.length < PASSWORD_MIN_LENGTH)
const canSubmit = computed(() => Boolean(code.value.trim()) && !passwordShort.value)
const codeError = computed(() => (failure.value === 'code'
  ? 'This reset link was used already, has expired or isn’t right. Ask your admin for a new one.'
  : ''))
const passwordError = computed(() => (failure.value === 'password' ? 'Choose a stronger password.' : ''))
const genericError = computed(() => (failure.value && !['code', 'password'].includes(failure.value) ? failure.value : ''))

async function submit() {
  if (!canSubmit.value || loading.value) return
  loading.value = true
  failure.value = null
  try {
    await props.resetPassword({ code: code.value.trim(), newPassword: password.value })
    toast.success('Password set. Sign in with it.')
    await router.replace(props.loginPath)
  } catch (error) {
    const reason = apiErrorCode(error)
    failure.value = reason === 'password_reset_invalid'
      ? 'code'
      : reason === 'password_policy_violation'
        ? 'password'
        : requestFailureMessage(error, 'Couldn’t set the password.')
  } finally {
    loading.value = false
  }
}
</script>
