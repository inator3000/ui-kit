<script setup lang="ts">
import { ref } from 'vue'
import { Checkbox, DateInput, Field, FormGrid, FormStack, NumberInput, Radio, RadioGroup, SegmentedPicker, Select, TextArea, TextInput, Toggle, ToggleField } from '@inator3000/ui-kit/v2'

// Every control, each in a Field. Type a name over 20 characters to see
// the error; hover a field to see nothing happen.
const name = ref('')
const serial = ref('')
const price = ref<number | null>(null)
const currency = ref<string | null>('EUR')
const bought = ref<string | null>(null)
const quantity = ref<number | null>(1)
const status = ref<'owned' | 'wanted' | 'gone'>('owned')
// Six choices do not fit a phone's row: three to a row there (`phoneColumns`), one row above.
const qualifier = ref('between')
const qualifiers = [
  { value: 'exact', label: 'Exact' },
  { value: 'about', label: 'About' },
  { value: 'before', label: 'Before' },
  { value: 'after', label: 'After' },
  { value: 'between', label: 'Between' },
  { value: 'range', label: 'From–to' },
]
const place = ref(false)
const searchable = ref(true)
const keep = ref(true)
const policy = ref<'move' | 'delete'>('move')
const notes = ref('')
</script>

<template>
  <FormStack>
    <Field label="Name" :error="name.length > 20 ? 'At most 20 characters' : ''">
      <TextInput v-model="name" placeholder="Sony A7 III, Garage, Box of cables…" :maxlength="40" clearable />
    </Field>
    <FormGrid>
      <Field label="Serial number" optional>
        <TextInput v-model="serial" placeholder="S/N" mono />
      </Field>
      <Field label="Quantity">
        <NumberInput v-model="quantity" :min="1" :max="999" :precision="0" stepper />
      </Field>
    </FormGrid>
    <FormGrid>
      <Field label="Price" optional>
        <NumberInput v-model="price" :precision="2" placeholder="0.00" suffix="€" />
      </Field>
      <Field label="Currency">
        <Select v-model="currency" :options="[{ value: 'EUR', label: 'Euro' }, { value: 'UAH', label: 'Hryvnia' }, { value: 'USD', label: 'US dollar', group: 'More' }]" placeholder="Pick one" />
      </Field>
    </FormGrid>
    <Field label="Bought on" optional>
      <DateInput v-model="bought" placeholder="Pick a date" clearable />
    </Field>
    <Field label="Status" group>
      <SegmentedPicker v-model="status" :options="[{ value: 'owned', label: 'Owned' }, { value: 'wanted', label: 'Wanted', tone: '#f5c451' }, { value: 'gone', label: 'Gone' }]" aria-label="Status" />
    </Field>
    <Field label="Date qualifier" hint="phoneColumns: 3 — two rows of three on a phone" group>
      <SegmentedPicker v-model="qualifier" :options="qualifiers" :phone-columns="3" aria-label="Date qualifier" />
    </Field>
    <ToggleField v-model="place" label="It is a place" description="A room, shelf or box: it shows under Places." />
    <Field label="Found by search" hint="A bare Toggle, named by its aria-label" group>
      <Toggle v-model="searchable" aria-label="Found by search" />
    </Field>
    <Field label="What happens to the things inside" group>
      <RadioGroup v-model="policy" aria-label="What happens to the things inside">
        <Radio value="move">Move them to the top level</Radio>
        <Radio value="delete" description="There is no undo.">Delete them too</Radio>
      </RadioGroup>
    </Field>
    <Checkbox v-model="keep" description="They stay in the history.">Keep the photos</Checkbox>
    <Field label="Notes" optional>
      <TextArea v-model="notes" placeholder="Anything worth remembering" :min-rows="2" :max-rows="6" />
    </Field>
  </FormStack>
</template>
