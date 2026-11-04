<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Field, FormGrid, FormStack, Modal, ModalFooter } from '@inator/ui-kit/v2'

// A form dialog: the fields in a stack, two side by side in a grid, Cancel
// and Save in the footer. `dirty` while something is typed, so closing asks;
// `busy` while Save runs, so nothing closes it.
const show = ref(false)
const name = ref('')
const price = ref('')
const shop = ref('')
const saving = ref(false)
const dirty = computed(() => Boolean(name.value || price.value || shop.value))

function open() {
  name.value = ''
  price.value = ''
  shop.value = ''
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
          <input v-model="name" class="demo-input" placeholder="Sony A7 III, Garage, Box of cables…" />
        </Field>
        <FormGrid>
          <Field label="Price" optional>
            <input v-model="price" class="demo-input" inputmode="decimal" placeholder="0" />
          </Field>
          <Field label="Shop" optional hint="where it was bought">
            <input v-model="shop" class="demo-input" />
          </Field>
        </FormGrid>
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

<style>
/* The docs' own text input, until the v2 inputs land. */
.demo-input {
  width: 100%;
  height: 36px;
  padding: 0 11px;
  border: 1px solid rgba(255, 255, 255, .08);
  border-radius: 9px;
  background: rgba(255, 255, 255, .05);
  color: var(--color-text-strong);
  font: inherit;
}
.demo-input:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand) 45%, transparent);
  outline-offset: 1px;
}
</style>
