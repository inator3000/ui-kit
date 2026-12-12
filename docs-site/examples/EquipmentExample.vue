<script setup lang="ts">
import { EquipmentPage } from '@inator3000/ui-kit/v2'
import { demoClient } from './equipmentDemo'

// The page with nothing on it yet, on the in-memory stand-in for the backend
// kit's routes (equipmentDemo.ts, under the code): an application passes
// `createEquipmentClient(api)`. Add a coffee machine, test it, open its
// diagnostics; what is added stays on this page.
const client = demoClient()
</script>

<template>
  <EquipmentPage :client="client" app-name="Cookinator" note="Offline equipment never blocks cooking." />
</template>
