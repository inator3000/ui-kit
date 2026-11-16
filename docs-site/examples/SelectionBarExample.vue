<script setup lang="ts">
import { AddOutline, DownloadOutline, FlagOutline, ListOutline, SwapHorizontalOutline, TrashOutline } from '@vicons/ionicons5'
import { ref } from 'vue'
import { Button, Icon, SelectionBar } from '@inator/ui-kit/v2'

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
        <Button size="small"><template #icon><Icon><ListOutline /></Icon></template>Add to list</Button>
        <Button size="small"><template #icon><Icon><AddOutline /></Icon></template>Add class</Button>
        <Button size="small"><template #icon><Icon><SwapHorizontalOutline /></Icon></template>Move</Button>
        <Button size="small"><template #icon><Icon><FlagOutline /></Icon></template>Status</Button>
        <Button size="small"><template #icon><Icon><DownloadOutline /></Icon></template>Export</Button>
        <Button size="small" tone="danger"><template #icon><Icon><TrashOutline /></Icon></template>Delete</Button>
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
