<script setup lang="ts">
import { ref } from 'vue'
import { EquipmentConfigForm, FormStack } from '@inator3000/ui-kit/v2'
import { coffeeProvider } from './equipmentDemo'

// A provider's settings as a form, from its manifest's fields, for a saved
// machine: a line, a number, two secrets (both stored: the caption says so,
// an empty field keeps the value; the optional one gets a switch that
// removes it on save), a choice and a switch. The server refused the
// address: its message sits under the field. The controls go in the
// caller's FormStack.
const values = ref<Record<string, unknown>>({ host: 'coffee.local', port: 6053, cup: 'mug', auto_off: true })
const clearSecrets = ref<string[]>([])
const errors = { host: 'No device answers at this address' }
</script>

<template>
  <div class="ex-eqform">
    <FormStack>
      <EquipmentConfigForm
        v-model:values="values"
        v-model:clear-secrets="clearSecrets"
        :fields="coffeeProvider.fields"
        :stored-secrets="['api_key', 'pin']"
        :errors="errors"
      />
    </FormStack>
    <p class="ex-eqform__out">values {{ JSON.stringify(values) }}<br>clear_secrets {{ JSON.stringify(clearSecrets) }}</p>
  </div>
</template>

<style scoped>
.ex-eqform__out { margin: 14px 0 0; color: var(--color-text-muted); font-family: var(--ik-font-mono); font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
</style>
