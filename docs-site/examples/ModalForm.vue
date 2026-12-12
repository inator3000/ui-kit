<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, DateInput, Field, FormGrid, FormStack, Modal, ModalFooter, NumberInput, Select, TextInput } from '@inator3000/ui-kit/v2'

// A form dialog: the fields in a stack, two side by side in a grid, Cancel
// and Save in the footer. `dirty` while something is typed, so closing asks;
// `busy` while Save runs, so nothing closes it. The select and the date
// open inside the dialog: they are the browser's own.
const show = ref(false)
const name = ref('')
const price = ref<number | null>(null)
const currency = ref<string | null>('EUR')
const bought = ref<string | null>(null)
const saving = ref(false)
const dirty = computed(() => Boolean(name.value || price.value !== null || bought.value))

function open() {
  name.value = ''
  price.value = null
  bought.value = null
  show.value = true
}
function save() {
  saving.value = true
  setTimeout(() => {
    saving.value = false
    show.value = false
  }, 900)
}
</script>

<template>
  <Button variant="primary" @click="open">Add thing</Button>
  <Modal v-model:show="show" title="Add thing" size="compact" :dirty="dirty" :busy="saving">
    <form @submit.prevent="save">
      <FormStack>
        <Field label="Name">
          <TextInput v-model="name" placeholder="Sony A7 III, Garage, Box of cables…" />
        </Field>
        <FormGrid>
          <Field label="Price" optional>
            <NumberInput v-model="price" :precision="2" placeholder="0.00" />
          </Field>
          <Field label="Currency">
            <Select v-model="currency" :options="[{ value: 'EUR', label: 'Euro' }, { value: 'UAH', label: 'Hryvnia' }]" />
          </Field>
        </FormGrid>
        <Field label="Bought on" optional>
          <DateInput v-model="bought" placeholder="Pick a date" clearable />
        </Field>
      </FormStack>
    </form>
    <template #footer="{ requestClose }">
      <ModalFooter>
        <Button :disabled="saving" @click="requestClose">Cancel</Button>
        <Button variant="primary" :loading="saving" @click="save">Save</Button>
      </ModalFooter>
    </template>
  </Modal>
</template>
