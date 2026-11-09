<template>
  <Modal :show="show" :title="expired ? 'Delete token?' : 'Revoke token?'" size="narrow" :busy="loading" @update:show="onShow">
    <form :id="formId" novalidate @submit.prevent="confirm">
      <FormStack>
        <p v-if="expired" class="ik-credential-copy">
          <b>{{ token.name }}</b> has expired and no longer works. Deleting it removes it from this list.
        </p>
        <p v-else class="ik-credential-copy">
          <b>{{ token.name }}</b> will stop working immediately. Anything using it will start failing with <code>401 Unauthorized</code>.
        </p>

        <div class="ik-credential-summary">
          <div class="ik-credential-summary__row">
            <span class="ik-credential-summary__name">{{ token.name }}</span>
            <MaskedToken :prefix="token.prefix" :last4="token.last4" :mask="12" />
          </div>
          <div class="ik-credential-summary__info">
            last used {{ formatCredentialTime(token.last_used) }} · created {{ formatCredentialTime(token.created) }}
          </div>
        </div>

        <Field :label="`Type ${word} to confirm`">
          <TextInput v-model="typed" :placeholder="word" mono :disabled="loading" autocomplete="off" name="confirm-word" />
        </Field>
      </FormStack>
    </form>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template #meta>
          <template v-if="loading">{{ expired ? 'deleting…' : 'revoking…' }}</template>
          <template v-else>esc to cancel</template>
        </template>
        <Button size="large" :disabled="loading" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" tone="danger" type="submit" :form="formId" :disabled="!canSubmit" :loading="loading">
          {{ expired ? 'Delete token' : 'Revoke token' }}
        </Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// Revoke an active token, or delete an expired one (it already stopped
// working, so the words say so), in a narrow v2 `Modal` with a type-to-
// confirm gate: the red primary button stays disabled until `confirmWord`
// (or `deleteConfirmWord` for an expired token) is typed, in any case. Not
// a `ConfirmDialog`: that has no field and no busy state, and the request
// runs with the dialog open. Cancel, Escape, the × and a click outside emit
// `close`; the button emits `confirm`. Nothing closes it while `loading`.
import { computed, ref, useId } from 'vue'
import { formatCredentialTime } from '../credentials/format'
import type { TokenListItem } from '../credentials/types'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import MaskedToken from './MaskedToken.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import TextInput from './TextInput.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  token: TokenListItem
  loading?: boolean
  confirmWord?: string
  /** What the user types to delete an expired token. */
  deleteConfirmWord?: string
}>(), {
  loading: false,
  confirmWord: 'revoke',
  deleteConfirmWord: 'delete',
})

const emit = defineEmits<{
  close: []
  confirm: []
}>()

const show = ref(true)
const formId = `ik-revoke-token-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const expired = computed(() => props.token.status === 'expired')
const word = computed(() => (expired.value ? props.deleteConfirmWord : props.confirmWord))
const typed = ref('')
const canSubmit = computed(() => !props.loading && typed.value.trim().toLowerCase() === word.value.toLowerCase())

function confirm() {
  if (canSubmit.value) emit('confirm')
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
