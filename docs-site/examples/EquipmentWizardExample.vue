<script setup lang="ts">
import { ref } from 'vue'
import { Button, EquipmentWizard, type Equipment } from '@inator3000/ui-kit/v2'
import { demoClient, providers, seeded } from './equipmentDemo'

// The wizard on its own, over the in-memory client: Add chooses a provider
// first, then its form; Configure opens the saved machine's form, its
// stored API key never shown (an empty field keeps it). Test connection
// answers before anything is saved; `saved` gets what the client returned.
const client = demoClient(seeded())
const show = ref(false)
const editing = ref<Equipment | null>(null)
const last = ref('')

function add() {
  editing.value = null
  show.value = true
}
function configure() {
  editing.value = seeded()[0]!
  show.value = true
}
function saved(result: unknown) {
  const item = result as Equipment
  last.value = `${editing.value ? 'saved' : 'added'} ${item.name} (${item.provider_id}), secrets stored: ${item.stored_secrets.join(', ') || 'none'}`
}
</script>

<template>
  <div class="ex-eqwizard">
    <Button variant="primary" @click="add">Add equipment</Button>
    <Button @click="configure">Configure Eletta</Button>
    <EquipmentWizard
      v-model:show="show"
      :providers="providers"
      :equipment="editing"
      :create="client.create"
      :update="client.update"
      :test-draft="client.testDraft"
      app-name="Cookinator"
      @saved="saved"
    />
    <p v-if="last" class="ex-eqwizard__out" role="status">{{ last }}</p>
  </div>
</template>

<style scoped>
.ex-eqwizard { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.ex-eqwizard__out { flex-basis: 100%; margin: 4px 0 0; color: var(--color-text-muted); font-family: var(--ik-font-mono); font-size: 12px; }
</style>
