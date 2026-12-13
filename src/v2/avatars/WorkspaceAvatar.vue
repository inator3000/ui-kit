<template>
  <EntityAvatar :name="name" :src="src" :alt="alt" :size="size" kind="workspace" :tone="tone" />
</template>

<script setup lang="ts">
// A workspace's avatar: its picture (`url`, the API's workspace avatar URL:
// backend-kit `/api/workspaces/<id>/avatar/<version>`) loaded through the
// images `provideAccountAvatars` gave (by default the API context's), or the initials of `name` until it
// has loaded, without one, or when it fails. The frame is `EntityAvatar`'s,
// and always a rounded square: a workspace's avatar is (`kind="workspace"`).
import EntityAvatar from '../components/EntityAvatar.vue'
import { useAvatarSource } from './avatars'

const props = withDefaults(defineProps<{
  name: string
  url?: string | null
  alt?: string
  size?: number
  tone?: 'neutral' | 'brand'
}>(), { url: null, alt: '', size: 36, tone: 'neutral' })

const src = useAvatarSource(() => props.url)
</script>
