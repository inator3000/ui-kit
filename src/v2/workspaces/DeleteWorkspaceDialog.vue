<template>
  <Modal :show="show" :title="`Delete ${name}`" size="compact" :busy="busy" @update:show="value => emit('update:show', value)">
    <form @submit.prevent="confirm">
      <FormStack>
        <p class="ik-delete-workspace__text">
          Deletes {{ summary || 'everything in it' }} for every member. This can’t be undone<template v-if="exportHint">; export it first to keep a copy</template>.
        </p>
        <Field :label="`Type ${name} to confirm`">
          <TextInput v-model="typed" autocomplete="off" :aria-label="`Type ${name} to confirm`" />
        </Field>
        <InlineNotice v-if="failure" tone="error">{{ failure }}</InlineNotice>
      </FormStack>
    </form>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button :disabled="busy" @click="requestClose">Cancel</Button>
        <Button variant="primary" tone="danger" :disabled="!matches" :loading="busy" @click="confirm">Delete workspace</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { requestFailureMessage } from '../api/errors'
import { useToast } from '../toast'
import Button from '../components/Button.vue'
import Field from '../components/Field.vue'
import FormStack from '../components/FormStack.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Modal from '../components/Modal.vue'
import ModalFooter from '../components/ModalFooter.vue'
import TextInput from '../components/TextInput.vue'

// Deleting a workspace for every member (backend-kit `DELETE /workspaces/{id}`
// with `confirm_name`): its name typed exactly turns Delete on; a refusal
// stays in the dialog; "<name> deleted" once it is gone (`deleted`: the
// application reads its workspaces again and moves to another).
const props = withDefaults(defineProps<{
  show: boolean
  name: string
  /** What goes with it ("214 people · 12 places"); "everything in it" without. */
  summary?: string
  /** Sends the typed name. */
  remove: (typedName: string) => Promise<unknown>
  /** Adds "export it first to keep a copy". */
  exportHint?: boolean
}>(), { summary: '', exportHint: false })
const emit = defineEmits<{ 'update:show': [show: boolean], deleted: [name: string] }>()
const toast = useToast()

const typed = ref('')
const busy = ref(false)
const failure = ref('')
watch(() => props.show, (open) => {
  if (!open) return
  typed.value = ''
  failure.value = ''
})
const matches = computed(() => typed.value.trim() === props.name.trim())

async function confirm() {
  if (!matches.value || busy.value) return
  const name = props.name
  busy.value = true
  failure.value = ''
  try {
    await props.remove(typed.value.trim())
  } catch (error) {
    failure.value = requestFailureMessage(error, 'The workspace could not be deleted')
    busy.value = false
    return
  }
  busy.value = false
  emit('update:show', false)
  toast.success(`${name} deleted`)
  emit('deleted', name)
}
</script>

<style>
.ik-delete-workspace__text {
  margin: 0;
  color: var(--color-text-muted);
  line-height: 1.5;
}
</style>
