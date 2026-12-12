<script setup lang="ts">
import { ref } from 'vue'
import { AuthBackdrop, AuthPageTemplate, SegmentedPicker, SignInForm, type AuthBackdropArt } from '@inator3000/ui-kit/v2'
import DemoAuthArt from './DemoAuthArt.vue'

// The frame is the kit's, the art the application's: `field` tilts a
// faint field of glyphs past the edges; `lines` and `trace` lay thin line
// art over the whole page at a stronger opacity, untilted.
const art = ref<AuthBackdropArt>('field')
const arts = [
  { value: 'field' as const, label: 'field' },
  { value: 'lines' as const, label: 'lines' },
  { value: 'trace' as const, label: 'trace' },
]
</script>

<template>
  <div class="auth-demo">
    <SegmentedPicker v-model="art" :options="arts" size="small" aria-label="Backdrop art" class="auth-demo__switch" />
    <AuthPageTemplate logo-name="Net" mode="login" description="Your network is waiting.">
      <template #background>
        <AuthBackdrop :art="art"><DemoAuthArt :art="art" /></AuthBackdrop>
      </template>
      <SignInForm :autofocus="false" />
    </AuthPageTemplate>
  </div>
</template>

<style scoped>
.auth-demo { --ik-auth-min-height: 600px; overflow: hidden; border-radius: 10px; }
.auth-demo__switch { margin: 0 auto 12px; }
</style>
