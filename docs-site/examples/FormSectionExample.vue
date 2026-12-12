<script setup lang="ts">
import { ref } from 'vue'
import { Button, Field, FormGrid, FormSection, FormStack, TextInput } from '@inator3000/ui-kit/v2'

// Two sections of a long form: one with an action on its band and an ×,
// one that every record has. Press the ×: the section folds to a line with
// Undo. "Light" outlines the first for a moment, as a pencil that opened the
// form at it would.
const removed = ref(false)
const lit = ref(false)
function light() {
  lit.value = true
  setTimeout(() => { lit.value = false }, 1600)
}
</script>

<template>
  <FormStack :gap="16">
    <FormSection name="details" title="Details" :removed="removed" :lit="lit" cleared="2 values cleared" @remove="removed = true" @undo="removed = false">
      <template #actions>
        <Button size="small" variant="quiet" @click="light">Light</Button>
      </template>
      <FormGrid>
        <Field label="Manufacturer" optional><TextInput placeholder="Sony" /></Field>
        <Field label="Model" optional><TextInput placeholder="ILCE-7M3" /></Field>
      </FormGrid>
    </FormSection>
    <FormSection name="notes" title="Notes & tags" fixed>
      <Field label="Notes" optional><TextInput placeholder="Anything worth remembering" /></Field>
    </FormSection>
  </FormStack>
</template>
