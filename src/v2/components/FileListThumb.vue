<template>
  <button
    v-if="openable && src"
    type="button"
    class="ik-file-list__thumb ik-file-list__thumb--open"
    :aria-label="`${openLabel} ${label}`"
    @click="emit('open')"
  >
    <img :src="src" alt="" draggable="false">
  </button>
  <span v-else class="ik-file-list__thumb">
    <img v-if="src" :src="src" :alt="label" draggable="false">
    <svg v-else class="ik-file-list__glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </svg>
  </span>
</template>

<script setup lang="ts">
// A FileList row's square: a picked photo's own picture (an object URL of
// its bytes, released when the row goes or the file changes), a saved one's
// thumbnail (through `images` when the API wants its credentials), cropped
// to fill the square; the document glyph for anything else. With
// `openable` a picture is a button that opens it.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useAuthedImage, type AuthedImages } from '../composables/useAuthedImage'
import { isPicturedFile } from './fileList'

const props = defineProps<{
  file?: File | null
  url?: string | null
  images?: AuthedImages | null
  label: string
  openable?: boolean
  openLabel: string
}>()
const emit = defineEmits<{ open: [] }>()

const saved = useAuthedImage(() => (props.file ? null : props.images ?? null), () => (props.file ? '' : props.url ?? ''))
const own = ref('')
function release() {
  if (own.value) URL.revokeObjectURL(own.value)
  own.value = ''
}
watch(() => props.file, (file) => {
  release()
  if (isPicturedFile(file)) own.value = URL.createObjectURL(file)
}, { immediate: true })
onBeforeUnmount(release)

const src = computed(() => (props.file ? own.value : saved.value))
</script>
