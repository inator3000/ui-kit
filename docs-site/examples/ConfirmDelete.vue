<script setup lang="ts">
import { ref } from 'vue'
import { Button, ConfirmDialog } from '@inator3000/ui-kit/v2'

// A question with two answers. `tone="danger"` colours the confirm button
// red; focus starts on Cancel, so Enter never deletes by accident.
const show = ref(false)
const answer = ref('')
</script>

<template>
  <Button tone="danger" @click="show = true">Delete</Button>
  <span style="margin-left: 10px; color: var(--color-text-muted); font-size: 13px">{{ answer }}</span>
  <ConfirmDialog
    v-model:show="show"
    title="Delete this thing?"
    content="It goes, with its photos and documents. There is no undo."
    confirm-label="Delete"
    tone="danger"
    @confirm="answer = 'deleted'"
    @cancel="answer = 'kept'"
  />
</template>
