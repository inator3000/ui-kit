<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, ConfirmHost, TextInput, useConfirmAction, useDiscardGuard } from '@inator3000/ui-kit/v2'

// A full-page editor: with `route: true` the router leaving the page asks
// too; here Cancel asks. Under `AppScaffold` the scaffold's ConfirmHost
// shows the question; this page has no scaffold, so it mounts its own.
const saved = ref('Hall shelf')
const name = ref(saved.value)
const said = ref('')
const dirty = computed(() => name.value !== saved.value)

const { confirmDiscard } = useDiscardGuard({
  dirty,
  prompt: { title: 'Leave without saving?', content: 'The changes to this place are not saved yet.', confirmLabel: 'Leave', cancelLabel: 'Keep editing' },
})
const ask = useConfirmAction()

async function cancel() {
  if (!(await confirmDiscard())) {
    said.value = 'kept editing'
    return
  }
  name.value = saved.value
  said.value = 'left'
}

async function remove() {
  const yes = await ask({ title: 'Delete this place?', content: 'Its things stay, with no place.', confirmLabel: 'Delete', tone: 'danger' })
  said.value = yes ? 'deleted' : 'kept'
}
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
    <TextInput v-model="name" aria-label="Name" style="width: 220px" />
    <Button @click="cancel">Cancel</Button>
    <Button tone="danger" @click="remove">Delete</Button>
    <span style="color: var(--color-text-muted); font-size: 13px">{{ dirty ? 'unsaved' : 'saved' }}{{ said ? ` · ${said}` : '' }}</span>
  </div>
  <ConfirmHost />
</template>
