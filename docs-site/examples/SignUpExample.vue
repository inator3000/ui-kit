<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, AuthBackdrop, SignUpPage, type SignUpDetails } from '@inator3000/ui-kit/v2'
import DemoAuthArt from './DemoAuthArt.vue'

// A pretend registration: the username "taken" is refused as the backend
// kit refuses it, the invite "USED" too; anything else creates the
// account. Create account stays off until the password has 6 characters;
// the meter under it says how strong it is.
const created = ref('')
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
const refusal = (code: string) =>
  new ApiError(new Response(JSON.stringify({ detail: { code } }), { status: 409 }), code, { detail: { code } }, 'POST')

async function register({ invite, username }: SignUpDetails) {
  await wait(900)
  if (invite.toUpperCase() === 'USED') throw refusal('invite_code_invalid')
  if (username === 'taken') throw refusal('username_taken')
  created.value = username
  return true
}
</script>

<template>
  <div class="auth-demo">
    <SignUpPage
      logo-name="Thing"
      description="Start keeping track of your things."
      invite-hint="Paste the invite code from this instance's admin."
      :register="register"
      :autofocus="false"
    >
      <template #background>
        <AuthBackdrop><DemoAuthArt art="field" /></AuthBackdrop>
      </template>
    </SignUpPage>
    <p class="auth-demo__note">{{ created ? `Created ${created}.` : 'Type a password to see the meter; try the username “taken” or the invite “USED”.' }}</p>
  </div>
</template>

<style scoped>
.auth-demo { --ik-auth-min-height: 720px; overflow: hidden; border-radius: 10px; }
.auth-demo__note { margin: 10px 0 0; color: var(--color-text-muted); font-size: 13px; text-align: center; }
</style>
