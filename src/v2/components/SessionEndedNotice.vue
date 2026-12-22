<template>
  <InlineNotice v-if="active && session" class="ik-session-ended" :tone="session.signedIn === 'same' ? 'success' : 'warning'">
    {{ { none: message, same: restoredMessage, other: otherAccountMessage }[session.signedIn] }}
    <template v-if="session.signedIn === 'none'" #actions>
      <Button size="small" variant="soft" :href="session.signInUrl" new-tab>{{ signInLabel }}</Button>
    </template>
  </InlineNotice>
</template>

<script setup lang="ts">
// The session ended while a changed form is open: what the form says instead
// of losing what was typed to the sign-in page. "Sign in" opens another tab;
// back from it, the words say that Save works again, or, signed in as another
// account, that this form cannot be saved so. Nothing is drawn until
// that happens. While `active` (the form is open and changed) the page is
// kept: `createInatorApiContext`'s redirect to sign-in waits until the form
// is closed or saved (`session/sessionEnded`).
//
// Every `Modal` with `dirty` has one. A full-page editor puts one beside its
// Save, with its own `dirty` as `active`.
import { computed, onBeforeUnmount, watch } from 'vue'
import { holdSessionForm, sessionEnded } from '../session/sessionEnded'
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'

const props = withDefaults(defineProps<{
  /** The form is open and has something the user would lose. */
  active: boolean
  message?: string
  restoredMessage?: string
  otherAccountMessage?: string
  signInLabel?: string
}>(), {
  message: 'Your session has ended, so this is not saved yet. What you typed stays here: sign in in another tab, then save again.',
  restoredMessage: 'You are signed in again. Save once more.',
  otherAccountMessage: 'Another account is signed in now, so this cannot be saved as yours. What you typed stays here: copy it, or sign in as yourself in another tab.',
  signInLabel: 'Sign in',
})

const session = computed(() => sessionEnded.value)

let release: (() => void) | null = null
watch(() => props.active, (active) => {
  release?.()
  release = active ? holdSessionForm() : null
}, { immediate: true })
onBeforeUnmount(() => release?.())
</script>
