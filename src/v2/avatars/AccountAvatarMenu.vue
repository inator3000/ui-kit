<template>
  <span class="ik-avatar-menu">
    <ActionMenu
      class="ik-avatar-menu__menu"
      :options="options"
      :aria-label="menuLabel"
      :title="menuLabel"
      :described-by="describedBy"
      variant="quiet"
      shape="round"
      align="start"
      :disabled="upload.busy.value || removing"
    >
      <template #icon>
        <span class="ik-avatar-menu__face" :style="{ '--ik-avatar-menu-size': `${size}px` }">
          <AccountAvatar :name="name" :url="url" :size="size" tone="brand" />
          <span class="ik-avatar-menu__badge"><component :is="icons.edit" /></span>
        </span>
      </template>
    </ActionMenu>
    <input
      ref="input"
      class="ik-avatar-menu__input"
      type="file"
      :accept="AVATAR_ACCEPT"
      tabindex="-1"
      aria-hidden="true"
      @change="picked"
    >
    <AvatarCropDialog v-model:show="cropping" :file="file" :upload="upload" kind="user" @saved="url => emit('changed', url)" />
  </span>
</template>

<script setup lang="ts">
// The account's avatar on Settings → Account, with its controls on it: the
// avatar is a round button with a pencil on its lower right corner, and a
// click (or Enter, Space, ArrowDown) on either opens a menu, `ActionMenu`'s
// (a sheet on a phone): "Upload photo" opens the file picker and the crop
// (`AvatarCropDialog`); "Remove photo" (with a picture) asks first and
// removes it. A picture single sign-on brought (`source="sso"`) cannot be
// removed here, since the next sign-in would bring it back: its row is
// shown off, saying "Synced from <ssoLabel>. Change it there, or upload
// your own." An upload always replaces it. `describedBy` names the text
// beside it that says so, for a screen reader on the button. A refused file
// or a failed removal is `problem` (`v-model:problem`), for the page to say
// beside the avatar; `changed` says the new URL or `null`.
import { computed, ref, watch } from 'vue'
import ActionMenu from '../components/ActionMenu.vue'
import type { ActionMenuOption } from '../components/actionMenu'
import { icons } from '../icons/icons'
import AccountAvatar from './AccountAvatar.vue'
import AvatarCropDialog from './AvatarCropDialog.vue'
import { useAvatarControls } from './avatarControls'
import { AVATAR_ACCEPT, type AvatarUpload } from './avatars'

const props = withDefaults(defineProps<{
  upload: AvatarUpload
  /** The account's name: the initials without a picture. */
  name: string
  /** The current picture's URL; `null` without one. */
  url?: string | null
  /** Where the picture came from (backend-kit `/auth/me` `avatar_source`): `sso` keeps Remove off. */
  source?: 'upload' | 'sso' | null
  /** The sign-in provider's name (`avatar_sso_label`, its button's label). */
  ssoLabel?: string | null
  /** The id of the text beside the avatar that says where it came from. */
  describedBy?: string
  size?: number
}>(), { url: null, source: null, ssoLabel: null, describedBy: '', size: 34 })
const emit = defineEmits<{ changed: [url: string | null] }>()
const problem = defineModel<string>('problem', { default: '' })

const input = ref<HTMLInputElement | null>(null)
const controls = useAvatarControls({
  upload: () => props.upload,
  kind: () => 'user',
  input,
  changed: url => emit('changed', url),
})
const { file, cropping, removing, picked } = controls
watch(controls.problem, value => { problem.value = value })

const menuLabel = 'Change photo'
const synced = computed(() => props.url != null && props.source === 'sso')
const provider = computed(() => props.ssoLabel || 'single sign-on')

const options = computed<ActionMenuOption[]>(() => [
  { key: 'upload', label: 'Upload photo', icon: icons.upload, onSelect: () => controls.choose() },
  ...(props.url
    ? [{
        key: 'remove',
        label: 'Remove photo',
        icon: icons.delete,
        tone: 'danger' as const,
        disabled: synced.value,
        reason: synced.value ? `Synced from ${provider.value}. Change it there, or upload your own.` : undefined,
        onSelect: () => { void controls.remove() },
      }]
    : []),
])
</script>

<style>
.ik-avatar-menu {
  display: inline-flex;
}
.ik-avatar-menu__input { display: none; }
/* The avatar is the button: no frame or fill of its own, the focus ring
   and the press round it. */
.ik-avatar-menu .ik-action-menu__trigger.ik-button {
  --ik-button-height: var(--ik-avatar-menu-trigger, 34px);
  width: auto;
  height: auto;
  padding: 0;
  border: 0;
  background: none;
}
.ik-avatar-menu .ik-action-menu__trigger .ik-button__icon {
  width: auto;
  height: auto;
}
.ik-avatar-menu__face {
  position: relative;
  display: inline-flex;
  width: var(--ik-avatar-menu-size, 34px);
  height: var(--ik-avatar-menu-size, 34px);
}
/* The pencil on the avatar's lower right corner, ringed in the card's
   colour so it reads as lying on top. */
.ik-avatar-menu__badge {
  position: absolute;
  right: -4px;
  bottom: -4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-surface-raised-card, #242427);
  border-radius: 999px;
  background: var(--color-brand, var(--color-text-muted));
  color: var(--color-on-brand, #111);
  transition: transform .12s ease-out;
}
.ik-avatar-menu .ik-avatar-menu__badge svg {
  width: 10px;
  height: 10px;
}
.ik-avatar-menu .ik-action-menu__trigger:hover:not(:disabled) .ik-avatar-menu__badge,
.ik-avatar-menu .ik-action-menu--open .ik-avatar-menu__badge {
  transform: scale(1.1);
}
@media (prefers-reduced-motion: reduce) {
  .ik-avatar-menu__badge { transition: none; }
}
</style>
