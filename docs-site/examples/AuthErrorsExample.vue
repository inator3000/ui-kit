<script setup lang="ts">
import { computed, ref } from 'vue'
import { ApiError, AuthPageTemplate, SegmentedPicker, SignInForm, signInError } from '@inator3000/ui-kit/v2'

// What the form shows for each answer `signInError` maps: a refusal under
// its field, anything else as an error notice over the button.
const failures = {
  password: new ApiError(new Response('{}', { status: 401 }), 'Invalid credentials', { detail: { code: 'invalid_credentials' } }, 'POST'),
  limited: new ApiError(new Response('{}', { status: 429, headers: { 'Retry-After': '30' } }), 'Too many', { detail: { code: 'login_rate_limited' } }, 'POST'),
  offline: new TypeError('Failed to fetch'),
}
type Failure = keyof typeof failures | 'user'
const failure = ref<Failure>('password')
const options = [
  { value: 'password' as const, label: 'wrong password' },
  { value: 'user' as const, label: 'unknown user' },
  { value: 'limited' as const, label: 'rate limited' },
  { value: 'offline' as const, label: 'offline' },
]
const error = computed(() => (failure.value === 'user' ? 'unknown-user' : signInError(failures[failure.value])))
</script>

<template>
  <div class="auth-demo">
    <SegmentedPicker v-model="failure" :options="options" size="small" aria-label="Failure" class="auth-demo__switch" />
    <AuthPageTemplate logo-name="Thing" mode="login">
      <SignInForm :error="error" :autofocus="false" />
    </AuthPageTemplate>
  </div>
</template>

<style scoped>
.auth-demo { --ik-auth-min-height: 600px; overflow: hidden; border-radius: 10px; }
.auth-demo__switch { margin: 0 auto 12px; }
</style>
