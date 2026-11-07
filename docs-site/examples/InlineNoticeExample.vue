<script setup lang="ts">
import { ref } from 'vue'
import { AlertCircleOutline, InformationCircleOutline } from '@vicons/ionicons5'
import { Button, InlineNotice } from '@inator/ui-kit/v2'

// The four tones; one with an action beside the words; one with a title
// and a glyph; one with a glyph and an action both.
const showAll = ref(false)
</script>

<template>
  <div class="ex-notice">
    <InlineNotice tone="info">Only the workspace's owners can import.</InlineNotice>
    <InlineNotice tone="success">Imported 240 things; nothing was skipped.</InlineNotice>
    <InlineNotice tone="warning">The slot takes a Display; this is a Server. It can still go in.</InlineNotice>
    <InlineNotice tone="error">Could not save the thing: the name is taken.</InlineNotice>
    <InlineNotice tone="warning">
      {{ showAll ? '12 warnings: 3 rows had no name, 9 an unknown class.' : '12 warnings' }}
      <template #actions>
        <Button size="small" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : 'Show all' }}</Button>
      </template>
    </InlineNotice>
    <InlineNotice tone="info" title="Already imported">
      <template #icon><InformationCircleOutline /></template>
      This export was imported on 3 May; importing it again adds nothing.
    </InlineNotice>
    <InlineNotice tone="error">
      <template #icon><AlertCircleOutline /></template>
      Could not load the accounts.
      <template #actions>
        <Button size="small">Retry</Button>
      </template>
    </InlineNotice>
  </div>
</template>

<style scoped>
.ex-notice {
  display: grid;
  gap: 10px;
}
</style>
