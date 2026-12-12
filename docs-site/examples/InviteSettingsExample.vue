<script setup lang="ts">
import { onMounted } from 'vue'
import { InviteSettingsPanel, useInviteManager, useToast } from '@inator3000/ui-kit/v2'
import { inviteServer } from './credentialDemo'

// The invite panel over the pretend server: New invite takes a note and an
// expiry, reveals the code and its share link (each with a Copy that
// toasts), and the row's ⋮ copies or revokes an unused invite.
const toast = useToast()
const invites = useInviteManager({
  ...inviteServer(),
  errorMessage: (error, operation) => (error instanceof Error && error.message) || `Invite ${operation} failed`,
})
onMounted(() => { void invites.load() })
</script>

<template>
  <InviteSettingsPanel
    :manager="invites"
    base-url="https://things.example.test"
    @revoked="result => result.status === 'applied' && toast.success('Invite revoked')"
  />
</template>
