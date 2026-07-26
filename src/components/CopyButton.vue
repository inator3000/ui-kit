<script setup lang="ts">
import { NButton, useMessage } from 'naive-ui'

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

const message = useMessage()

async function copy() {
  if (!props.value) return
  try {
    await navigator.clipboard.writeText(props.value)
    message.success(`${props.label} copied`)
  } catch {
    message.error('Copy failed')
  }
}
</script>

<template>
  <n-button
    :size="size"
    :quaternary="quaternary"
    :disabled="!value"
    :aria-label="`Copy ${label}`"
    :title="`Copy ${label}`"
    @click="copy"
  >
    <span v-if="mono" style="font-family: monospace; letter-spacing: 1px">
      {{ mask ? '****' : (display ?? value ?? '') }}
    </span>
    <template v-else>
      {{ mask ? '****' : (display ?? value ?? '') }}
    </template>
  </n-button>
</template>
