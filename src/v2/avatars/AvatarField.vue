<template>
  <div class="ik-avatar-field">
    <Button size="small" :disabled="upload.busy.value" @click="choose">{{ url ? changeLabel : uploadLabel }}</Button>
    <Button v-if="url" size="small" variant="quiet" tone="danger" :loading="removing" :disabled="upload.busy.value" @click="remove">{{ removeLabel }}</Button>
    <input
      ref="input"
      class="ik-avatar-field__input"
      type="file"
      :accept="AVATAR_ACCEPT"
      tabindex="-1"
      aria-hidden="true"
      @change="picked"
    >
    <p v-if="problem" class="ik-avatar-field__problem" role="alert">{{ problem }}</p>
    <AvatarCropDialog v-model:show="cropping" :file="file" :upload="upload" :kind="kind" @saved="url => emit('changed', url)" />
  </div>
</template>

<script setup lang="ts">
// The picture's controls on Settings → Account (and, with
// `kind="workspace"`, on Settings → Workspace → General, the crop in a
// rounded square): "Upload picture" (or
// "Change" once there is one) opens the file picker for the photo types the
// backend decodes; a file of another type or over 10 MB is refused here,
// under the buttons, and anything else opens `AvatarCropDialog`. "Remove"
// (with a picture) asks first ("Remove your avatar?", or the workspace's,
// the kit's ConfirmDialog; no undo afterwards) and removes it once
// confirmed; Cancel keeps it and sends nothing. The
// `AvatarUpload` (`useAvatarUpload`) sends both; `changed` says the new URL
// or `null`.
import { ref } from 'vue'
import Button from '../components/Button.vue'
import AvatarCropDialog from './AvatarCropDialog.vue'
import { useAvatarControls } from './avatarControls'
import { AVATAR_ACCEPT, type AvatarUpload } from './avatars'

const props = withDefaults(defineProps<{
  upload: AvatarUpload
  /** The current picture's URL; `null` without one. */
  url?: string | null
  uploadLabel?: string
  changeLabel?: string
  removeLabel?: string
  /** Whose picture it is: a person's (round, the default) or a workspace's (a rounded square). */
  kind?: 'user' | 'workspace'
}>(), { url: null, uploadLabel: 'Upload picture', changeLabel: 'Change', removeLabel: 'Remove', kind: 'user' })
const emit = defineEmits<{ changed: [url: string | null] }>()

const input = ref<HTMLInputElement | null>(null)
const { file, cropping, removing, problem, choose, picked, remove } = useAvatarControls({
  upload: () => props.upload,
  kind: () => props.kind,
  input,
  changed: url => emit('changed', url),
})

</script>

<style>
.ik-avatar-field {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}
/* On a phone Change sits over Remove: side by side they squeeze the e-mail
   beside them until it breaks mid-word. */
@media (max-width: 480px) {
  .ik-avatar-field {
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: stretch;
    gap: 4px;
  }
}
.ik-avatar-field__input { display: none; }
.ik-avatar-field__problem {
  flex: 1 0 100%;
  margin: 0;
  font-size: 12.5px;
  text-align: right;
  color: var(--color-danger, var(--color-error, var(--ik-tone-danger-fallback)));
}
</style>
