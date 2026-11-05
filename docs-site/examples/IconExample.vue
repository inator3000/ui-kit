<script setup lang="ts">
import { AddOutline, ChevronForwardOutline, CubeOutline, ShieldCheckmarkOutline } from '@vicons/ionicons5'
import { Button, Icon } from '@inator/ui-kit/v2'

// In the text at the text's size, at a set size beside a name, named when
// it stands alone, and inside a Button.
</script>

<template>
  <div class="ex-icons">
    <p>
      Garage <Icon :size="12"><ChevronForwardOutline /></Icon> Shelf B <Icon :size="12"><ChevronForwardOutline /></Icon> Box of cables
    </p>
    <p class="ex-icons__row">
      <Icon :size="16"><CubeOutline /></Icon>
      <span>Sony A7 III</span>
      <Icon :size="16" label="Under warranty" class="ex-icons__ok"><ShieldCheckmarkOutline /></Icon>
    </p>
    <p>Mid-sentence it is 1em of the text: <Icon><CubeOutline /></Icon> like a letter.</p>
    <Button variant="soft"><Icon :size="16"><AddOutline /></Icon> Add a thing</Button>
  </div>
</template>

<style scoped>
.ex-icons {
  display: grid;
  gap: 12px;
  color: var(--color-text-strong);
}

.ex-icons p {
  margin: 0;
}

.ex-icons__row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ex-icons__ok {
  color: var(--color-brand);
}
</style>
