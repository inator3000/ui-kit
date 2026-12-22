<script setup lang="ts">
import { ref } from 'vue'
import { ApiError, Button, Field, FormStack, RecordChangedNotice, recordChange, TextArea, type RecordChange } from '@inator3000/ui-kit/v2'

// A save refused because an aunt saved the same person first: the text stays,
// and the newer version is loaded only when asked for.
const note = ref('Born in Poltava, moved to Lviv in 1912.')
const change = ref<RecordChange | null>(null)
const loading = ref(false)

/** What backend-kit answers (409) when the record is not the one the form was opened on. */
function refused() {
  const body = { detail: { code: 'record_changed', message: 'The record has changed', params: { changed_by: 'aunt', changed_at: new Date(Date.now() - 120_000).toISOString(), changed_by_you: false } } }
  return new ApiError(new Response(JSON.stringify(body), { status: 409 }), body.detail.message, body, 'PUT')
}
function save() {
  try {
    throw refused()
  } catch (error) {
    change.value = recordChange(error)
  }
}
function reload() {
  loading.value = true
  setTimeout(() => {
    note.value = 'Born in Poltava in 1890.'
    loading.value = false
    change.value = null
  }, 600)
}
</script>

<template>
  <FormStack>
    <Field label="Note"><TextArea v-model="note" /></Field>
    <RecordChangedNotice :change="change" :loading="loading" @reload="reload" />
    <Button variant="primary" @click="save">Save</Button>
  </FormStack>
</template>
