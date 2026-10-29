<script setup lang="ts">
import { computed, ref } from 'vue'
import { CloudUploadOutline, DocumentTextOutline, TrashOutline } from '@vicons/ionicons5'
import { NIcon } from 'naive-ui'
import SoftButton from './SoftButton.vue'
import { isOutsideFileDrag, trackInPageDrags } from './photos/files'
import { formatBytes } from '../runtime/numbers'

const props = withDefaults(defineProps<{
  modelValue: File[]
  accept?: string
  multiple?: boolean
  title?: string
  activeTitle?: string
  hint?: string
}>(), {
  accept: '',
  multiple: false,
  title: 'Drop or choose a file',
  activeTitle: 'Drop files here',
  hint: '',
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: File[]): void
}>()

const input = ref<HTMLInputElement | null>(null)
const dragDepth = ref(0)
const dragging = computed(() => dragDepth.value > 0)

// Only files dragged in from outside the page: a photo nudged inside it is
// not an upload (photos/files.ts).
trackInPageDrags()

function matchesAccept(file: File) {
  if (!props.accept.trim()) return true
  return props.accept.split(',').some((rule) => {
    const normalized = rule.trim().toLowerCase()
    if (!normalized) return false
    if (normalized.startsWith('.')) return file.name.toLowerCase().endsWith(normalized)
    if (normalized.endsWith('/*')) return file.type.toLowerCase().startsWith(normalized.slice(0, -1))
    return file.type.toLowerCase() === normalized
  })
}

function addFiles(files: File[]) {
  const accepted = files.filter(matchesAccept)
  if (!accepted.length) return
  emit('update:modelValue', props.multiple ? [...props.modelValue, ...accepted] : [accepted[0]])
}

function onInput(event: Event) {
  const target = event.target as HTMLInputElement
  addFiles(Array.from(target.files ?? []))
  target.value = ''
}

// Not cancelling dragenter and dragover leaves the browser's "no drop"
// answer for anything else, so such a drop never reaches onDrop.
function onDragEnter(event: DragEvent) {
  if (!isOutsideFileDrag(event)) return
  event.preventDefault()
  dragDepth.value += 1
}

function onDragOver(event: DragEvent) {
  if (isOutsideFileDrag(event)) event.preventDefault()
}

function onDragLeave() {
  dragDepth.value = Math.max(0, dragDepth.value - 1)
}

function onDrop(event: DragEvent) {
  dragDepth.value = 0
  if (!isOutsideFileDrag(event)) return
  event.preventDefault()
  addFiles(Array.from(event.dataTransfer?.files ?? []))
}

function removeFile(index: number) {
  emit('update:modelValue', props.modelValue.filter((_, fileIndex) => fileIndex !== index))
}
</script>

<template>
  <div class="ak-file-dropzone-wrap">
    <button
      type="button"
      class="ak-file-dropzone"
      :class="{ 'ak-file-dropzone--dragging': dragging }"
      @click="input?.click()"
      @dragenter="onDragEnter"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <n-icon aria-hidden="true" :component="CloudUploadOutline" size="28" />
      <span class="ak-file-dropzone__copy">
        <b>{{ dragging ? activeTitle : (modelValue.length && multiple ? 'Add more files' : title) }}</b>
        <small>{{ hint }}</small>
      </span>
      <input ref="input" tabindex="-1" type="file" :accept="accept" :multiple="multiple" @change="onInput">
    </button>

    <div v-if="modelValue.length" class="ak-file-dropzone__files">
      <div v-for="(file, index) in modelValue" :key="`${file.name}-${file.size}-${file.lastModified}-${index}`" class="ak-file-dropzone__file">
        <n-icon aria-hidden="true" :component="DocumentTextOutline" />
        <div>
          <strong>{{ file.name }}</strong>
          <small>{{ file.type || 'file' }} · {{ formatBytes(file.size) }}</small>
        </div>
        <SoftButton icon-only size="tiny" tone="danger" :aria-label="`Remove ${file.name}`" @click="removeFile(index)">
          <template #icon><n-icon aria-hidden="true" :component="TrashOutline" /></template>
        </SoftButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ak-file-dropzone-wrap { display: grid; gap: 8px; min-width: 0; }
.ak-file-dropzone { display: flex; width: 100%; min-height: 74px; align-items: center; gap: 12px; box-sizing: border-box; padding: 14px; border: 1px dashed var(--color-border-strong, rgba(255,255,255,.16)); border-radius: 10px; background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 5%, transparent); color: var(--color-text-muted, #92949b); cursor: pointer; font: inherit; text-align: left; transition: border-color .16s ease, background .16s ease, color .16s ease; }
.ak-file-dropzone:hover, .ak-file-dropzone--dragging { border-color: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 55%, transparent); background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 9%, transparent); color: var(--color-text-strong, #e2e3e5); }
.ak-file-dropzone:focus-visible { outline: 2px solid color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 45%, transparent); outline-offset: 2px; }
.ak-file-dropzone input { display: none; }
.ak-file-dropzone__copy { display: flex; min-width: 0; flex-direction: column; gap: 3px; }
.ak-file-dropzone__copy b { color: var(--color-text-strong, #e2e3e5); font-size: var(--inator-font-control); }
.ak-file-dropzone__copy small, .ak-file-dropzone__file small { color: var(--color-text-muted, #92949b); font-family: "JetBrains Mono", ui-monospace, Menlo, monospace; font-size: var(--inator-font-caption); }
.ak-file-dropzone__files { display: grid; max-height: 190px; overflow: auto; border: 1px solid var(--color-border, rgba(255,255,255,.09)); border-radius: 10px; }
.ak-file-dropzone__file { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 11px; border-bottom: 1px solid var(--color-border, rgba(255,255,255,.09)); }
.ak-file-dropzone__file:last-child { border-bottom: 0; }
.ak-file-dropzone__file > div { display: grid; min-width: 0; gap: 2px; }
.ak-file-dropzone__file strong { overflow: hidden; color: var(--color-text-strong, #e2e3e5); font-size: var(--inator-font-body); text-overflow: ellipsis; white-space: nowrap; }
</style>
