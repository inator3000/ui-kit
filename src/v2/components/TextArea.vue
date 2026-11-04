<template>
  <span v-bind="rootAttrs" class="ik-control ik-textarea" :class="{ 'ik-control--disabled': disabled }">
    <textarea
      ref="area"
      v-bind="inputAttrs"
      class="ik-control__input ik-textarea__input"
      :value="modelValue ?? ''"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :readonly="readonly"
      :maxlength="maxlength"
      :rows="minRows"
      :style="{ height: height ? `${height}px` : undefined }"
      @input="onInput"
    />
  </span>
</template>

<script setup lang="ts">
// Several lines of text. Grows with its content between `minRows` and
// `maxRows` (then scrolls), from the textarea's own scroll height, so a
// note never needs a drag handle.
import { nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useTemplateRef, watch } from 'vue'
import { splitAttrs } from '../attrs'
import '../styles/control.css'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | null
  placeholder?: string
  disabled?: boolean
  readonly?: boolean
  maxlength?: number | string
  minRows?: number
  maxRows?: number
}>(), {
  modelValue: '',
  placeholder: '',
  disabled: false,
  readonly: false,
  maxlength: undefined,
  minRows: 3,
  maxRows: 8,
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { root: rootAttrs, input: inputAttrs } = splitAttrs(useAttrs())
const area = useTemplateRef<HTMLTextAreaElement>('area')
const height = ref<number | null>(null)

/** Line height and vertical padding, read from the element so the rows match the font. */
function metrics(element: HTMLTextAreaElement) {
  const style = getComputedStyle(element)
  const line = Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.5
  const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
  return { line, padding }
}

function fit() {
  const element = area.value
  if (!element) return
  const { line, padding } = metrics(element)
  const min = Math.round(props.minRows * line + padding)
  const max = Math.round(props.maxRows * line + padding)
  element.style.height = `${min}px`
  const wanted = element.scrollHeight
  height.value = Math.min(max, Math.max(min, wanted))
  element.style.height = `${height.value}px`
}

function onInput(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  fit()
}

// Mounted while hidden (a Modal's body before the dialog opens), the
// textarea has no scroll height to read: it fits again when it gets a
// size, and whenever its width changes (the lines rewrap). The fit waits
// for the next frame: it changes the observed height, and doing that inside
// the callback is the observer loop Chromium reports as a window error.
let observer: ResizeObserver | undefined
onMounted(() => {
  fit()
  if (typeof ResizeObserver !== 'undefined' && area.value) {
    let seenWidth = -1
    observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      if (width === seenWidth) return
      seenWidth = width
      requestAnimationFrame(fit)
    })
    observer.observe(area.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => [props.modelValue, props.minRows, props.maxRows], () => { void nextTick(fit) })
defineExpose({ focus: () => area.value?.focus() })
</script>

<style>
.ik-textarea {
  align-items: stretch;
}

.ik-textarea__input {
  height: auto;
  padding: 8px var(--ik-control-padding);
  line-height: 1.45;
  resize: none;
  overflow-y: auto;
}
</style>
