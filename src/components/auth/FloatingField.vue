<!--
  FloatingField.vue — animated floating-label input.

  v-model:value → input value
  props (all optional except label):
    label            string                  — label and float
    type             'text' | 'password' | 'email' | 'tel' | 'url'  (default 'text')
    autocomplete     string
    autoFocus        boolean
    mono             boolean                 — render input in monospace
    invalid          boolean
    hint             string                  — small text below the field
    error            string                  — small text below when invalid (replaces hint)
    action           { label, onClick }      — text link at the right of the meta row
    placeholder      string                  — hint shown once the label has floated
                                                 (focused and empty); hidden while the
                                                 label sits inside the field

  Slots:
    suffix                                   — custom suffix node (override password eye-toggle)

  When type='password', a built-in eye-toggle is rendered. Override with the suffix slot.
-->
<template>
  <div>
    <div
      class="ak-floating"
      :class="[
        hasValue && 'ak-has-value',
        invalid  && 'ak-invalid',
        hasSuffix && 'ak-has-suffix',
      ]"
    >
      <input
        :id="fieldId"
        ref="inputEl"
        class="ak-float-input"
        :class="{ 'ak-mono': mono }"
        :type="effectiveType"
        :value="modelValue ?? ''"
        :autocomplete="autocomplete"
        :maxlength="maxlength"
        :placeholder="placeholder ?? ' '"
        :aria-invalid="invalid || undefined"
        :aria-describedby="(invalid && error) || hint ? descriptionId : undefined"
        :style="mono ? { letterSpacing: '1px' } : null"
        @input="onInput"
      />
      <label :for="fieldId" class="ak-float-label">{{ label }}</label>

      <!-- suffix: custom slot OR built-in password eye-toggle -->
      <template v-if="$slots.suffix">
        <slot name="suffix" />
      </template>
      <button
        v-else-if="type === 'password'"
        type="button"
        class="ak-float-suffix"
        :title="show ? 'Hide password' : 'Show password'"
        :aria-pressed="show"
        @click="show = !show"
      >
        <n-icon aria-hidden="true" :component="show ? EyeOffOutline : EyeOutline" :size="16" />
      </button>
    </div>

    <div
      v-if="hint || error || action"
      class="ak-field-meta"
      :class="{ 'ak-error': invalid && error }"
    >
      <span :id="descriptionId" class="ak-hint">{{ invalid && error ? error : hint }}</span>
      <a v-if="action" class="ak-action" @click="action.onClick">{{ action.label }}</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, useId, useSlots } from 'vue'
import { NIcon } from 'naive-ui'
import { EyeOutline, EyeOffOutline } from '@vicons/ionicons5'

interface Action {
  label: string
  onClick: (e?: MouseEvent) => void
}

const props = withDefaults(defineProps<{
  modelValue?:  string | null
  label:        string
  type?:        'text' | 'password' | 'email' | 'tel' | 'url'
  autocomplete?: string
  maxlength?:    number
  autoFocus?:   boolean
  mono?:        boolean
  invalid?:     boolean
  hint?:        string
  error?:       string
  action?:      Action
  placeholder?: string
}>(), {
  type: 'text',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
}>()

const slots = useSlots()
const fieldId = useId()
const descriptionId = `${fieldId}-description`
const show = ref(false)
const inputEl = ref<HTMLInputElement | null>(null)

const hasValue = computed(() => props.modelValue !== '' && props.modelValue != null)
const hasSuffix = computed(() => !!slots.suffix || props.type === 'password')
const effectiveType = computed(() =>
  props.type === 'password' ? (show.value ? 'text' : 'password') : props.type
)

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}

onMounted(() => {
  if (props.autoFocus) inputEl.value?.focus()
})
</script>

<style scoped>
.ak-floating {
  position: relative;
  box-sizing: border-box;
  height: 46px;
  background: var(--color-surface-2, #222226);
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 8px;
  transition: border-color .15s, box-shadow .15s;
}
.ak-floating:focus-within {
  border-color: var(--color-brand-ring, rgba(251,191,36,.32));
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--color-brand-ring, rgba(251,191,36,.32)), transparent 70%);
}
.ak-floating.ak-invalid {
  border-color: #ff8fa1;
  box-shadow: 0 0 0 3px color-mix(in oklab, rgba(255,107,129,.32), transparent 80%);
}

.ak-float-input {
  display: block;
  box-sizing: border-box;
  height: 100%;
  width: 100%;
  margin: 0;
  background: transparent;
  border: none;
  outline: none;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-control);
  line-height: 18px;
  font-family: 'Inter', system-ui, sans-serif;
  padding: 18px 12px 6px;
  letter-spacing: -0.1px;
  appearance: none;
}
.ak-float-input.ak-mono { font-family: 'JetBrains Mono', 'Courier New', monospace; }
.ak-floating.ak-has-suffix .ak-float-input { padding-right: 42px; }
.ak-float-input::placeholder { color: transparent; transition: color .15s; }
.ak-floating:focus-within .ak-float-input::placeholder { color: var(--color-text-dim, #90909a); }

.ak-float-label {
  position: absolute;
  left: 13px;
  top: 14px;
  font-size: var(--inator-font-control);
  line-height: 18px;
  color: var(--color-text-mute, #a0a0a8);
  transition: top .15s, font-size .15s, color .15s, letter-spacing .15s;
  font-family: 'Inter', system-ui, sans-serif;
}
.ak-floating.ak-has-value .ak-float-label,
.ak-floating:focus-within .ak-float-label {
  top: 6px;
  font-size: var(--inator-font-label);
  line-height: 12px;
  color: var(--color-text-mute, #a0a0a8);
  letter-spacing: 1.2px;
  font-weight: 600;
  text-transform: uppercase;
  font-family: 'JetBrains Mono', 'Courier New', monospace;
}
.ak-floating:focus-within .ak-float-label { color: var(--color-brand, var(--inator-color-text-muted)); }
.ak-floating.ak-invalid .ak-float-label { color: #ff8fa1 !important; }

.ak-float-suffix {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font: inherit;
  line-height: 1;
  border-radius: 6px;
  color: var(--color-text-dim, #90909a);
  cursor: pointer;
  background: transparent;
  border: none;
}
.ak-float-suffix:hover {
  color: var(--color-text-strong, #e2e3e5);
  background: rgba(255,255,255,.03);
}

.ak-field-meta {
  margin-top: 5px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: var(--inator-font-body);
  color: var(--color-text-mute, #a0a0a8);
  line-height: 1.4;
  gap: 12px;
}
.ak-hint { flex: 1; }
.ak-action {
  color: var(--color-text-mute, #a0a0a8);
  cursor: pointer;
}
.ak-action:hover { color: var(--color-text, #ccc); }
.ak-field-meta.ak-error { color: #ff8fa1; }
.ak-field-meta.ak-error .ak-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ak-field-meta.ak-error .ak-hint::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: #ff8fa1;
  display: inline-block;
  flex-shrink: 0;
}
</style>
