<template>
  <Modal :show="show" title="New workspace" size="compact" :busy="busy" :dirty="dirty" @update:show="value => emit('update:show', value)">
    <form @submit.prevent="create">
      <FormStack>
        <Field label="Name" :hint="hint" :error="failure">
          <TextInput v-model="name" :maxlength="128" aria-label="Name" autocomplete="off" />
        </Field>
      </FormStack>
    </form>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button :disabled="busy" @click="requestClose">Cancel</Button>
        <Button variant="primary" :disabled="!dirty" :loading="busy" @click="create">Create and switch</Button>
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
import Modal from '../components/Modal.vue'
import ModalFooter from '../components/ModalFooter.vue'
import TextInput from '../components/TextInput.vue'

export interface NewWorkspaceMade {
  id: string | number
  name: string
}

// "New workspace": a name, then the workspace is made (backend-kit `POST
// /workspaces`, the caller its owner) and opened (`open`: the application
// reads its workspaces again and switches, `switchWorkspace`). "<name>
// created" once it is open; a refusal stays in the dialog under the name.
const props = withDefaults(defineProps<{
  show: boolean
  create: (name: string) => Promise<NewWorkspaceMade>
  /** Reads the account's workspaces again and switches to the new one; false: it did not switch. */
  open: (workspace: NewWorkspaceMade) => Promise<boolean | void>
  /** Under the name: what the new workspace starts with. */
  hint?: string
}>(), { hint: 'You can rename it later. It starts empty.' })
const emit = defineEmits<{ 'update:show': [show: boolean], created: [workspace: NewWorkspaceMade] }>()
const toast = useToast()

const name = ref('')
const busy = ref(false)
const failure = ref('')
watch(() => props.show, (open) => {
  if (!open) return
  name.value = ''
  failure.value = ''
})
const dirty = computed(() => !!name.value.trim())

async function create() {
  const wanted = name.value.trim()
  if (!wanted || busy.value) return
  busy.value = true
  failure.value = ''
  let made: NewWorkspaceMade
  try {
    made = await props.create(wanted)
  } catch (error) {
    failure.value = requestFailureMessage(error, 'The workspace could not be created')
    busy.value = false
    return
  }
  emit('created', made)
  name.value = ''
  busy.value = false
  emit('update:show', false)
  try {
    if ((await props.open(made)) !== false) toast.success(`${made.name} created`)
  } catch (error) {
    toast.error(requestFailureMessage(error, `${made.name} was created, but it could not be opened`))
  }
}
</script>
