<script setup lang="ts">
// A value the user copies with one press: an address, a login, a key. The
// button shows the value (or `display`, or "****" with `mask`), cut with "…"
// when wider than its room; a press copies `value` and says so in a toast
// ("Login copied", "Copy failed"). Named and titled "Copy <label>: <value>"
// ("…: masked" for a secret). No value: disabled. The root's `CopyButton` on
// a v2 `Button`: a frameless `ghost` by default (the root's quaternary),
// `quiet` or `soft` for a framed one.
import { computed } from 'vue'
import Button from './Button.vue'
import { useToast } from '../toast'

const props = withDefaults(defineProps<{
  /** The text copied. Empty disables the button. */
  value: string | null | undefined
  /** What it is, in the toast and the name ("Login copied"). */
  label?: string
  /** Shown instead of `value`. */
  display?: string
  /** Show "****" instead of the value (a password). */
  mask?: boolean
  /** The v2 `Button` size. */
  size?: 'small' | 'toolbar' | 'medium' | 'large'
  /** The v2 `Button` look; `ghost` (no frame) by default. */
  variant?: 'ghost' | 'quiet' | 'soft'
  /** The shown text in the kit's monospace. */
  mono?: boolean
}>(), {
  label: 'Value',
  display: undefined,
  mask: false,
  size: 'small',
  variant: 'ghost',
  mono: false,
})

const toast = useToast()
const shown = computed(() => (props.mask ? '****' : (props.display ?? props.value ?? '')))
const name = computed(() => (props.mask ? `Copy ${props.label}: masked` : `Copy ${props.label}: ${shown.value}`))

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
  <Button
    class="ik-copy-button"
    :variant="variant"
    :size="size"
    :disabled="!value"
    :aria-label="name"
    :title="name"
    @click="copy"
  >
    <span class="ik-copy-button__value" :class="{ 'ik-copy-button__value--mono': mono }">{{ shown }}</span>
  </Button>
</template>

<style>
.ik-copy-button {
  min-width: 0;
  max-width: 100%;
  flex-shrink: 1;
}

.ik-copy-button__value {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ik-copy-button__value--mono {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
}
</style>
