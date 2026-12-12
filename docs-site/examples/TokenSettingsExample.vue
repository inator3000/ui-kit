<script setup lang="ts">
import { onMounted } from 'vue'
import { TokenSettingsPanel, useTokenManager, useToast } from '@inator3000/ui-kit/v2'
import { tokenServer } from './credentialDemo'

// The token panel over the pretend server: Create token asks for a name
// and the current password ("wrong" is refused), reveals the token once
// with Copy (a toast), and the row's ⋮ revokes (after the word is typed)
// or deletes an expired token. The page loads the manager; the panel
// retries. The toasts after create and revoke are the application's.
const toast = useToast()
const tokens = useTokenManager({
  ...tokenServer(),
  errorMessage: (error, operation) => (error instanceof Error && error.message) || `Token ${operation} failed`,
})
onMounted(() => { void tokens.load() })
</script>

<template>
  <TokenSettingsPanel
    :manager="tokens"
    base-url="https://things.example.test"
    require-current-password
    :scope-options="[['all', 'Everything'], ['read', 'Read only', 'lists and exports, nothing that changes a thing']]"
    @created="result => result.status === 'failed' && toast.error(tokens.createError.value || 'Token creation failed')"
    @revoked="result => result.status === 'applied' ? toast.success('Token revoked') : result.status === 'failed' && toast.error(tokens.revokeError.value || 'Token revocation failed')"
  />
</template>
