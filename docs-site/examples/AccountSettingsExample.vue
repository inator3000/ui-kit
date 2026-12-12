<script setup lang="ts">
import { AccountSettingsCard, Button, PasswordChangeButton, usePasswordChange, useToast } from '@inator3000/ui-kit/v2'

// The account card with Change password in its actions, over a pretend
// `POST /auth/password` that refuses "wrong" as the current password and
// accepts anything else after a moment.
const toast = useToast()
const password = usePasswordChange({
  api: {
    post: async (_path, body) => {
      await new Promise(resolve => setTimeout(resolve, 600))
      const { current_password: current } = body as { current_password: string }
      if (current === 'wrong') throw new Error('The current password is wrong.')
      return {}
    },
  },
})
</script>

<template>
  <AccountSettingsCard username="casey" secondary="casey@example.test" avatar-src="">
    <template #meta>member since 2024 · owner</template>
    <template #actions>
      <PasswordChangeButton
        :manager="password"
        username="casey"
        offer-token-revocation
        @changed="({ revokedApiTokens }) => toast.success(revokedApiTokens ? 'Password changed. Other devices were signed out and API tokens revoked.' : 'Password changed. Other devices were signed out.')"
      />
      <Button tone="danger" @click="toast.info('Signed out everywhere (pretend)')">Sign out everywhere</Button>
    </template>
  </AccountSettingsCard>
</template>
