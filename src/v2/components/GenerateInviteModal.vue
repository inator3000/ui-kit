<template>
  <Modal :show="show" title="Generate invite" subtitle="single-use code · self-hosted access" size="compact" :busy="loading" @update:show="onShow">
    <form :id="formId" novalidate @submit.prevent="submit">
      <FormStack>
        <Field label="For" optional>
          <TextInput v-model="note" placeholder="e.g. asuka" :maxlength="128" :disabled="loading" name="invite-note" />
          <span class="ik-credential-form__help">just a note for yourself — the recipient picks their own username on signup.</span>
        </Field>

        <InlineNotice v-if="error" tone="error" :message="error" reveal />
      </FormStack>
    </form>

    <template #footer="{ requestClose }">
      <ModalFooter>
        <template v-if="loading" #meta>generating…</template>
        <Button size="large" :disabled="loading" @click="requestClose">Cancel</Button>
        <Button size="large" variant="primary" type="submit" :form="formId" :loading="loading">Generate invite</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
// An optional note for a single-use invite, in a v2 `Modal`: a `TextInput`
// in a `Field` with its help line. Nobody picks a lifetime: the server's
// INVITE_TTL_DAYS (backend-kit) decides, so `submit` sends `expiresIn: ''`,
// which every backend-kit reads as its default; `presetExpiries` and
// `defaultExpiry` are accepted and ignored. Enter in the note submits. `close`, `submit` and `error` (why the last
// generate failed, under the fields) as the token dialog's.
import { ref, useId } from 'vue'
import type { CredentialExpiryPreset, InviteCreatePayload } from '../credentials/types'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import TextInput from './TextInput.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  presetExpiries?: readonly CredentialExpiryPreset[]
  /** @deprecated Ignored: the server's INVITE_TTL_DAYS is the lifetime. Removed in 2.0. */
  defaultExpiry?: string
  loading?: boolean
  /** Why the last generate failed, said in the dialog under the fields. */
  error?: string
}>(), {
  presetExpiries: undefined,
  defaultExpiry: undefined,
  loading: false,
  error: '',
})

const emit = defineEmits<{
  close: []
  submit: [payload: InviteCreatePayload]
}>()

const show = ref(true)
const formId = `ik-generate-invite-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const note = ref('')

function submit() {
  if (props.loading) return
  emit('submit', { note: note.value.trim(), expiresIn: '' })
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
