<script setup lang="ts">
import { Button, Toaster, useToast } from '@inator3000/ui-kit/v2'

// An application on no scaffold mounts one Toaster at its root (AppScaffold
// renders one); it is here so the example stands on its own. Every button
// adds a toast through useToast().
const toast = useToast()
let kept: ReturnType<typeof toast.info> | undefined

function keep() {
  kept?.dismiss()
  kept = toast.info('Stays until you dismiss it, or press the button again', { duration: 0 })
}
</script>

<template>
  <div class="ex-toast">
    <Toaster />
    <Button variant="soft" @click="toast.success('Token revoked')">Success</Button>
    <Button variant="soft" @click="toast.info('Photos went to documents')">Info</Button>
    <Button variant="soft" @click="toast.warning('Invite revoked, but the invite list could not be refreshed.')">Warning</Button>
    <Button variant="soft" tone="danger" @click="toast.error('The history entry could not be deleted')">Error</Button>
    <Button variant="quiet" @click="keep">Keep one</Button>
  </div>
</template>

<style scoped>
.ex-toast {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
