<script setup lang="ts">
import { computed } from 'vue'
import { NButton } from 'naive-ui'
import { useToast } from '../v2/toast'

const props = withDefaults(
  defineProps<{
    /** Text to copy. Falsy disables the button. */
    value: string | null | undefined
    /** Label used in success message ("X copied"). Defaults to "Value". */
    label?: string
    /** Display text. If omitted, uses value (use mask=true to show "****"). */
    display?: string
    /** Show "****" instead of the actual value (for secrets like passwords). */
    mask?: boolean
    /** naive-ui button size. */
    size?: 'tiny' | 'small' | 'medium' | 'large'
    /** Apply quaternary style (no border, transparent background). */
    quaternary?: boolean
    /** Use monospace font for the displayed text. */
    mono?: boolean
  }>(),
  { label: 'Value', mask: false, size: 'tiny', quaternary: true, mono: false },
)

// The v2 toasts: no provider between here and the `Toaster` the application mounts.
const toast = useToast()
const displayText = computed(() => (
  props.mask ? '****' : (props.display ?? props.value ?? '')
))
const accessibleLabel = computed(() => (
  props.mask
    ? `Copy ${props.label}: masked`
    : `Copy ${props.label}: ${displayText.value}`
))

async function copy() {
  if (!props.value) return
  try {
    await navigator.clipboard.writeText(props.value)
    toast.success(`${props.label} copied`)
  } catch {
    toast.error('Copy failed')
  }
}
</script>

<template>
  <n-button
    class="inator-copy-button"
    :size="size"
    :quaternary="quaternary"
    :disabled="!value"
    :aria-label="accessibleLabel"
    :title="accessibleLabel"
    @click="copy"
  >
    <span
      class="inator-copy-button__value"
      :class="{ 'inator-copy-button__value--mono': mono }"
    >
      {{ displayText }}
    </span>
  </n-button>
</template>

<style scoped>
.inator-copy-button {
  min-width: 0;
  max-width: 100%;
  flex-shrink: 1;
  overflow: hidden;
}

.inator-copy-button :deep(.n-button__content) {
  min-width: 0;
  overflow: hidden;
}

.inator-copy-button__value {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.inator-copy-button__value--mono {
  font-family: monospace;
  letter-spacing: 1px;
}
</style>
