<script setup lang="ts">
import { computed, useId, useSlots } from 'vue'
import { NSwitch } from 'naive-ui'

const props = withDefaults(defineProps<{
  label: string
  /** One note for both states, shown as it is. */
  description?: string
  /**
   * A note per state (#138). The one for the current state is shown, and the
   * kit starts it with «On: » / «Off: » so the reader knows which state it
   * describes (Misaka's rule for every switch whose note changes with it).
   * Setting either one replaces `description`; a state without its own note
   * shows none.
   */
  onDescription?: string
  offDescription?: string
  disabled?: boolean
  /** Shows the value without letting it change; unlike `disabled`, not dimmed. */
  readonly?: boolean
  size?: 'small' | 'medium' | 'large'
}>(), {
  description: '',
  onDescription: '',
  offDescription: '',
  // undefined, not false: naive-ui then takes the disabled state of the
  // surrounding NForm / NFormItem, as it does for its own controls (#72).
  disabled: undefined,
  readonly: false,
  size: 'medium',
})

const model = defineModel<boolean>({ default: false })
const labelId = useId()
const descriptionId = useId()
const slots = useSlots()

const perState = computed(() => Boolean(props.onDescription || props.offDescription))
const note = computed(() => {
  if (!perState.value) return props.description
  const text = model.value ? props.onDescription : props.offDescription
  if (!text) return ''
  return `${model.value ? 'On' : 'Off'}: ${text}`
})
// The description slot is a single note; per-state notes win over it.
const hasNote = computed(() => Boolean(note.value) || (!perState.value && Boolean(slots.description)))

function update(value: boolean) {
  if (!props.readonly) model.value = value
}
</script>

<template>
  <div
    class="inator-toggle-field"
    :class="{ 'inator-toggle-field--readonly': readonly }"
    role="group"
    :aria-labelledby="labelId"
  >
    <div class="inator-toggle-field__copy">
      <div :id="labelId" class="inator-toggle-field__label">{{ label }}</div>
      <div
        v-if="hasNote"
        :id="descriptionId"
        class="inator-toggle-field__description"
      >
        <template v-if="perState">{{ note }}</template>
        <slot v-else name="description">{{ note }}</slot>
      </div>
    </div>
    <n-switch
      :value="model"
      :size="size"
      :disabled="disabled"
      :rubber-band="!readonly"
      :aria-labelledby="labelId"
      :aria-describedby="hasNote ? descriptionId : undefined"
      :aria-readonly="readonly ? 'true' : undefined"
      @update:value="update"
    />
  </div>
</template>

<style>
.inator-toggle-field {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 13px;
  border: 1px solid var(--color-divider, #1f1f23);
  border-radius: 9px;
  background: rgba(255, 255, 255, .025);
}

.inator-toggle-field--readonly .n-switch .n-switch__rail {
  cursor: default;
}

.inator-toggle-field__copy {
  min-width: 0;
}

.inator-toggle-field__label {
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-body, 13px);
  font-weight: 650;
}

.inator-toggle-field__description {
  margin-top: 3px;
  color: var(--color-text-dim, #90909a);
  font-size: var(--inator-font-label, 11px);
  line-height: 1.4;
}
</style>
