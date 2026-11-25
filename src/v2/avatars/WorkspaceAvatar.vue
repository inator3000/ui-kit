<template>
  <EntityAvatar :name="name" :src="src" :alt="alt" :size="size" kind="workspace" :tone="tone" />
</template>

<script setup lang="ts">
// A workspace's avatar: its picture (`url`, the API's workspace avatar URL:
// backend-kit `/api/workspaces/<id>/avatar/<version>`) loaded through the
// images `provideAccountAvatars` gave, or the initials of `name` until it
// has loaded, without one, or when it fails. The frame is `EntityAvatar`'s,
// and always a rounded square: a workspace's avatar is (`kind="workspace"`).
import { useAuthedImage } from '../composables/useAuthedImage'
import EntityAvatar from '../components/EntityAvatar.vue'
import { useAccountAvatarImages } from './avatars'

const props = withDefaults(defineProps<{
  name: string
  url?: string | null
  alt?: string
  size?: number
  tone?: 'neutral' | 'brand'
}>(), { url: null, alt: '', size: 36, tone: 'neutral' })

const src = useAuthedImage(useAccountAvatarImages(), () => props.url)
</script>
