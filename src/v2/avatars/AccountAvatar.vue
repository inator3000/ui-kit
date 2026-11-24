<template>
  <EntityAvatar :name="name" :src="src" :alt="alt" :size="size" kind="user" :tone="tone" />
</template>

<script setup lang="ts">
// A person's avatar: their picture (`url`, the API's avatar URL: backend-kit
// `/api/avatars/<id>/<version>`) loaded through the images
// `provideAccountAvatars` gave, or the initials of `name` until it has
// loaded, without one, or when it fails. The frame is `EntityAvatar`'s, and
// always round: a person's avatar is (`kind="user"`).
import { useAuthedImage } from '../composables/useAuthedImage'
import EntityAvatar from '../components/EntityAvatar.vue'
import { useAccountAvatarImages } from './avatars'

const props = withDefaults(defineProps<{
  name: string
  url?: string | null
  alt?: string
  size?: number
  /** @deprecated A person's avatar is always round; this is ignored. */
  shape?: 'circle' | 'rounded'
  tone?: 'neutral' | 'brand'
}>(), { url: null, alt: '', size: 36, shape: 'circle', tone: 'neutral' })

const src = useAuthedImage(useAccountAvatarImages(), () => props.url)
</script>
