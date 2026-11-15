<template>
  <Modal :show="show" title="Generate invite" subtitle="single-use code · self-hosted access" size="compact" :busy="loading" @update:show="onShow">
    <form :id="formId" novalidate @submit.prevent="submit">
      <FormStack>
        <Field label="For" optional>
          <TextInput v-model="note" placeholder="e.g. asuka" :maxlength="128" :disabled="loading" name="invite-note" />
          <span class="ik-credential-form__help">just a note for yourself — the recipient picks their own username on signup.</span>
        </Field>

        <Field label="Expires in" group>
          <SegmentedPicker v-model="expiry" :options="expiryOptions" aria-label="Invite expiry" :disabled="loading" />
          <span class="ik-credential-form__help">after this, the code stops working even if unused.</span>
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
// An optional note and an expiry for a single-use invite, in a v2 `Modal`:
// a `TextInput` and a `SegmentedPicker` in `Field`s with their help lines.
// The default presets stop at 30 days: backend kit 0.2.9 refuses longer
// invite lifetimes, "never" included, unless the application lifts that.
// Enter in the note submits. `close`, `submit` and `error` (why the last
// generate failed, under the fields) as the token dialog's.
import { computed, ref, useId, watch } from 'vue'
import { DEFAULT_INVITE_EXPIRY_PRESETS } from '../credentials/admin'
import type { CredentialExpiryPreset, InviteCreatePayload } from '../credentials/types'
import Button from './Button.vue'
import Field from './Field.vue'
import FormStack from './FormStack.vue'
import InlineNotice from './InlineNotice.vue'
import Modal from './Modal.vue'
import ModalFooter from './ModalFooter.vue'
import SegmentedPicker from './SegmentedPicker.vue'
import type { SegmentOption } from './segmentedPicker'
import TextInput from './TextInput.vue'
import '../styles/credential-form.css'

const props = withDefaults(defineProps<{
  presetExpiries?: readonly CredentialExpiryPreset[]
  defaultExpiry?: string
  loading?: boolean
  /** Why the last generate failed, said in the dialog under the fields. */
  error?: string
}>(), {
  presetExpiries: () => DEFAULT_INVITE_EXPIRY_PRESETS,
  defaultExpiry: '7d',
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
const expiry = ref(props.defaultExpiry)
// The server's default can come after the dialog opened (read as it opens):
// it is taken while the user has not picked another.
watch(() => props.defaultExpiry, (next, before) => { if (expiry.value === before) expiry.value = next })
const expiryOptions = computed<SegmentOption<string>[]>(() => props.presetExpiries.map(([value, label]) => ({ value, label })))

function submit() {
  if (props.loading) return
  emit('submit', { note: note.value.trim(), expiresIn: expiry.value })
}

function onShow(value: boolean) {
  if (value) return
  show.value = false
  emit('close')
}
</script>
