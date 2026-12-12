<script setup lang="ts">
import { EquipmentStatus, type EquipmentState } from '@inator3000/ui-kit/v2'

// The chip for every health, and a stale one: the word is the provider's
// (`status`), the colour the health's; a state older than the freshness
// window says "· stale" and turns amber whatever its health was.
const state = (status: string, health: EquipmentState['health'], stale = false): Pick<EquipmentState, 'status' | 'health' | 'stale'> => ({ status, health, stale })
const states = [
  { state: state('online', 'ok'), note: 'answering' },
  { state: state('brewing', 'ok'), note: 'the provider’s own word' },
  { state: state('online', 'ok', true), note: 'not updated within the window' },
  { state: state('low water', 'warning'), note: 'works, with a warning' },
  { state: state('offline', 'error'), note: 'no answer' },
  { state: state('unknown', 'unknown'), note: 'never heard from' },
]
</script>

<template>
  <ul class="ex-eqstatus">
    <li v-for="item in states" :key="item.state.status + item.state.stale">
      <EquipmentStatus :state="item.state" />
      <span>{{ item.note }}</span>
    </li>
  </ul>
</template>

<style scoped>
.ex-eqstatus { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.ex-eqstatus li { display: flex; align-items: center; gap: 12px; }
.ex-eqstatus span { color: var(--color-text-muted); font-size: 13px; }
</style>
