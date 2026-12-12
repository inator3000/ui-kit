<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, AuthBackdrop, SignInPage, type SignInCredentials } from '@inator3000/ui-kit/v2'
import DemoAuthArt from './DemoAuthArt.vue'

// A pretend auth store: "sam" / "hunter22" signs in after a second; any
// other password is refused as the backend kit refuses it; the username
// "locked" gets a refusal in the server's own words. The page maps each
// (signInError) and opens `?next=` or home on success.
const signedIn = ref('')
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const refusal = (status: number, detail: unknown, message: string) =>
  new ApiError(new Response(JSON.stringify({ detail }), { status }), message, { detail }, 'POST')

async function login({ username, password }: SignInCredentials) {
  await wait(900)
  if (username === 'locked') throw refusal(400, 'This account is locked. Ask the admin to unlock it.', 'This account is locked. Ask the admin to unlock it.')
  if (password !== 'hunter22') throw refusal(401, { code: 'invalid_credentials', message: 'Invalid credentials' }, 'Invalid credentials')
  signedIn.value = username
  return true
}
</script>

<template>
  <div class="auth-demo">
    <SignInPage
      logo-name="Thing"
      description="Your things are waiting."
      register-path="/register"
      :login="login"
      :autofocus="false"
    >
      <template #background>
        <AuthBackdrop><DemoAuthArt art="field" /></AuthBackdrop>
      </template>
    </SignInPage>
    <p class="auth-demo__note">{{ signedIn ? `Signed in as ${signedIn}.` : 'Try sam / hunter22, a wrong password, or the username “locked”.' }}</p>
  </div>
</template>

<style scoped>
/* The page is the viewport's height in an application; here, a frame's. */
.auth-demo { --ik-auth-min-height: 640px; overflow: hidden; border-radius: 10px; }
.auth-demo__note { margin: 10px 0 0; color: var(--color-text-muted); font-size: 13px; text-align: center; }
</style>
