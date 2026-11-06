<template>
  <template v-for="field in shown" :key="field.key">
    <ToggleField
      v-if="field.type === 'boolean'"
      :model-value="values[field.key] === true"
      :label="field.label"
      :description="field.help ?? ''"
      :disabled="disabled"
      :data-equipment-field="field.key"
      @update:model-value="set(field.key, $event)"
    />
    <Field
      v-else
      :label="field.label"
      :optional="!field.required && !field.secret"
      :hint="field.secret && stored(field) ? 'stored' : ''"
      :error="errors[field.key] ?? ''"
      :data-equipment-field="field.key"
    >
      <TextInput
        v-if="field.secret"
        type="password"
        autocomplete="new-password"
        :model-value="String(values[field.key] ?? '')"
        :placeholder="secretPlaceholder(field)"
        :maxlength="field.max_length ?? undefined"
        :disabled="disabled || clearing(field)"
        @update:model-value="set(field.key, $event)"
      />
      <TextArea
        v-else-if="field.type === 'text'"
        :model-value="String(values[field.key] ?? '')"
        :placeholder="field.placeholder ?? ''"
        :maxlength="field.max_length ?? undefined"
        :disabled="disabled"
        @update:model-value="set(field.key, $event)"
      />
      <NumberInput
        v-else-if="field.type === 'integer' || field.type === 'number'"
        :model-value="typeof values[field.key] === 'number' ? values[field.key] as number : null"
        :min="field.minimum ?? undefined"
        :max="field.maximum ?? undefined"
        :precision="field.type === 'integer' ? 0 : undefined"
        :placeholder="field.placeholder ?? (field.default !== null ? String(field.default) : '')"
        :disabled="disabled"
        @update:model-value="set(field.key, $event)"
      />
      <Select
        v-else-if="field.type === 'select'"
        :model-value="(values[field.key] as string | null) ?? null"
        :options="field.options"
        :placeholder="field.placeholder ?? 'Choose…'"
        :disabled="disabled"
        @update:model-value="set(field.key, $event)"
      />
      <TextInput
        v-else
        :model-value="String(values[field.key] ?? '')"
        :placeholder="field.placeholder ?? ''"
        :maxlength="field.max_length ?? undefined"
        :disabled="disabled"
        @update:model-value="set(field.key, $event)"
      />
      <span v-if="field.help" class="ik-equipment-form__help">{{ field.help }}</span>
    </Field>
    <ToggleField
      v-if="field.secret && stored(field) && !field.required"
      :model-value="clearing(field)"
      :label="`Remove the stored ${field.label.toLowerCase()}`"
      description="Saving removes it; leave this off and the field empty to keep it."
      :disabled="disabled"
      :data-equipment-clear="field.key"
      @update:model-value="setClear(field.key, $event)"
    />
  </template>
</template>

<script setup lang="ts">
// A provider's settings as a form, built from its manifest: one control per
// field by type (a line, several lines, a number within its bounds, a
// switch, a choice), its caption and help, and the server's message for it.
// A secret is a password input that is never filled: with a stored value
// its caption says "stored" and the placeholder says an empty field keeps
// it; an optional stored secret gets a switch that removes it on save. The
// controls go inside the caller's `FormStack`.
import { computed } from 'vue'
import Field from './Field.vue'
import NumberInput from './NumberInput.vue'
import Select from './Select.vue'
import TextArea from './TextArea.vue'
import TextInput from './TextInput.vue'
import ToggleField from './ToggleField.vue'
import type { EquipmentConfigField } from '../equipment/types'

const props = withDefaults(defineProps<{
  fields: EquipmentConfigField[]
  /** Keys of the secret settings that have a stored value. */
  storedSecrets?: string[]
  /** Setting key → the server's (or the form's) message. */
  errors?: Record<string, string>
  disabled?: boolean
  /** False hides the secret fields (this person may not set or remove them). */
  secrets?: boolean
}>(), {
  storedSecrets: () => [],
  errors: () => ({}),
  disabled: false,
  secrets: true,
})

const shown = computed(() => (props.secrets ? props.fields : props.fields.filter(field => !field.secret)))

const values = defineModel<Record<string, unknown>>('values', { required: true })
const clearSecrets = defineModel<string[]>('clearSecrets', { default: () => [] })

function stored(field: EquipmentConfigField): boolean {
  return props.storedSecrets.includes(field.key)
}

function clearing(field: EquipmentConfigField): boolean {
  return clearSecrets.value.includes(field.key)
}

function secretPlaceholder(field: EquipmentConfigField): string {
  if (clearing(field)) return 'Removed on save'
  if (stored(field)) return 'Stored — leave empty to keep it'
  return field.placeholder ?? ''
}

function set(key: string, value: unknown) {
  values.value = { ...values.value, [key]: value }
}

function setClear(key: string, remove: boolean) {
  const others = clearSecrets.value.filter(item => item !== key)
  clearSecrets.value = remove ? [...others, key] : others
  // The server refuses a new value together with removing the stored one.
  if (remove) set(key, '')
}
</script>

<style>
.ik-equipment-form__help {
  display: block;
  margin-top: 2px;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.45;
}
</style>
