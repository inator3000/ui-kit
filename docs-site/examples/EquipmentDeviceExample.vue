<script setup lang="ts">
import { EquipmentPage, Toaster } from '@inator3000/ui-kit/v2'
import { demoClient, seeded } from './equipmentDemo'

// The page with devices on it: a coffee machine online, a treadmill whose
// state is older than its freshness window, a second machine offline with
// the reason. Each card's actions work: the pulse opens the diagnostics
// dialog, the arrows test the connection (a toast), the cog opens the
// configure wizard with the stored secret kept, the bin asks before deleting.
// The example mounts its own Toaster for the test's answer; an application
// has one at its root.
const client = demoClient(seeded())
</script>

<template>
  <Toaster />
  <EquipmentPage :client="client" app-name="Cookinator" note="Offline equipment never blocks cooking." />
</template>
