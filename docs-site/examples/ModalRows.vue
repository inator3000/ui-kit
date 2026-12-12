<script setup lang="ts">
import { ref } from 'vue'
import { Button, CardRows, Modal, Row, RowTile } from '@inator3000/ui-kit/v2'

// A picker: a question, then rows edge to edge on the dialog's inset. `tall`
// keeps one height while a list filters, so it does not jump as one types.
const show = ref(false)
const places = ['Flat', 'Garage', 'Box of cables', 'Shelf 3']
</script>

<template>
  <Button @click="show = true">Move to</Button>
  <Modal v-model:show="show" title="Move to" subtitle="Sony A7 III" size="compact" tall>
    <p style="margin: 0 0 10px; color: var(--color-text-muted); font-size: 13.5px">Where does it live now?</p>
    <CardRows>
      <Row v-for="place in places" :key="place" @activate="show = false">
        <template #leading>
          <RowTile>
            <svg viewBox="0 0 16 16" width="16" height="16"><path d="M2 4.5h4l1.5 1.5H14v6.5H2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /></svg>
          </RowTile>
        </template>
        {{ place }}
      </Row>
    </CardRows>
  </Modal>
</template>
