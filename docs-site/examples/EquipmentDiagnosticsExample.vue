<script setup lang="ts">
import { ref } from 'vue'
import { Button, EquipmentDiagnosticsModal, type Equipment } from '@inator3000/ui-kit/v2'
import { demoClient, seeded } from './equipmentDemo'

// The diagnostics dialog on its own: the device's state and freshness, its
// metrics and facts, the event feed newest first (frames in, commands out,
// a warning), Test connection inside it. Without a stream on the client it
// polls `diagnostics()`; the in-memory one answers at once.
const devices = seeded()
const client = demoClient(devices)
const show = ref(false)
const target = ref<Equipment | null>(null)

function open(item: Equipment) {
  target.value = item
  show.value = true
}
</script>

<template>
  <div class="ex-eqdiag">
    <Button v-for="item in devices" :key="item.id" @click="open(item)">{{ item.name }}</Button>
    <EquipmentDiagnosticsModal v-model:show="show" :equipment="target" :client="client" />
  </div>
</template>

<style scoped>
.ex-eqdiag { display: flex; flex-wrap: wrap; gap: 10px; }
</style>
