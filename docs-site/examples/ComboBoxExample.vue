<script setup lang="ts">
import { ref } from 'vue'
import { ComboBox, Field, FormStack } from '@inator3000/ui-kit/v2'

// One choice typed into, several as chips, and tags that can be made up.
const classes = [
  { value: 'server', label: 'Server' }, { value: 'phone', label: 'Phone' }, { value: 'nas', label: 'NAS' },
  { value: 'display', label: 'Display', group: 'Screens' }, { value: 'projector', label: 'Projector', group: 'Screens' },
]
const currencies = [{ value: 'EUR', label: 'Euro' }, { value: 'UAH', label: 'Hryvnia' }, { value: 'USD', label: 'US dollar' }, { value: 'PLN', label: 'Złoty' }]
const currency = ref<string | null>('EUR')
const picked = ref<string[]>(['server'])
const tags = ref<string[]>(['homelab'])
const known = ref([{ value: 'homelab', label: 'homelab' }, { value: 'proxmox', label: 'proxmox' }, { value: 'camera', label: 'camera' }])
</script>

<template>
  <FormStack>
    <Field label="Currency" hint="one choice, typed into">
      <ComboBox v-model="currency" :options="currencies" placeholder="Pick one" clearable />
    </Field>
    <Field label="Classes" hint="several, as chips">
      <ComboBox v-model="picked" :options="classes" multiple placeholder="Server, Phone, Display…" />
    </Field>
    <Field label="Tags" hint="type a tag and press Enter">
      <ComboBox v-model="tags" :options="known" multiple creatable placeholder="Type a tag and press Enter" @create="(label) => known.push({ value: label, label })" />
    </Field>
  </FormStack>
</template>
