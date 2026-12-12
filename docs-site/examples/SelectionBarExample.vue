<script setup lang="ts">
import { ref } from 'vue'
import { Button, Icon, SelectionBar, icons } from '@inator3000/ui-kit/v2'

const selecting = ref(false)
const count = ref(1)
const total = 1234
</script>

<template>
  <div class="ex-selection-bar">
    <Button size="small" @click="selecting = !selecting">{{ selecting ? 'Stop selecting' : 'Select' }}</Button>
    <Button v-if="selecting" size="small" variant="quiet" @click="count = count === total ? 1 : total">
      {{ count === total ? 'Pick one' : `Pick ${total}` }}
    </Button>
    <SelectionBar
      v-if="selecting"
      :count="count"
      :all-picked="count === total"
      label="Selected things"
      @pick-all="on => (count = on ? total : 1)"
      @done="selecting = false"
    >
      <template #actions>
        <Button size="small"><template #icon><Icon><icons.lists /></Icon></template>Add to list</Button>
        <Button size="small"><template #icon><Icon><icons.add /></Icon></template>Add class</Button>
        <Button size="small"><template #icon><Icon name="move" /></template>Move</Button>
        <Button size="small"><template #icon><Icon><icons.flag /></Icon></template>Status</Button>
        <Button size="small"><template #icon><Icon><icons.download /></Icon></template>Export</Button>
        <Button size="small" tone="danger"><template #icon><Icon><icons.delete /></Icon></template>Delete</Button>
      </template>
    </SelectionBar>
  </div>
</template>

<style scoped>
.ex-selection-bar {
  display: flex;
  gap: 8px;
}
</style>
