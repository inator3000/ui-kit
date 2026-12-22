<template>
  <Modal v-if="user" :show="true" size="compact" :busy="busy" :title="`Reset ${user.username}’s password`" @update:show="emit('close')">
    <FormStack>
      <p class="ik-credential-form__about">
        You get a one-time link to hand to {{ user.username }}. Once they set a new password with it, they are signed out everywhere.
      </p>
      <ToggleField v-model="revokeApiTokens" :label="REVOKE_TOKENS_LABEL" :description="REVOKE_TOKENS_DESCRIPTION" :disabled="busy" />
    </FormStack>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button size="large" :disabled="busy" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" :loading="busy" :disabled="busy" @click="emit('create', revokeApiTokens)">Create reset link</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Asked before a reset code is made, with `useAdminUserActions`'s
// `offerTokenRevocation`: whether the account's API tokens go too when the
// code is used. The same switch as the user's own password change has, off
// each time it opens. `create` says what was chosen; `PasswordResetRevealModal`
// shows the code after it.
import { ref, watch } from 'vue'
import { REVOKE_TOKENS_DESCRIPTION, REVOKE_TOKENS_LABEL } from '../credentials/revokeTokens'
import type { KitAdminUser } from '../credentials/admin'
import Button from './Button.vue'
import FormStack from './FormStack.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import ToggleField from './ToggleField.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  /** Whose password; null shows nothing. */
  user: Pick<KitAdminUser, 'id' | 'username'> | null
  /** The code is being made: the dialog stays. */
  busy?: boolean
}>(), { busy: false })
const emit = defineEmits<{ close: [], create: [revokeApiTokens: boolean] }>()

const revokeApiTokens = ref(false)
watch(() => props.user?.id, () => { revokeApiTokens.value = false })
</script>
