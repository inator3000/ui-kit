<template>
  <span
    class="inator-entity-avatar"
    :class="[
      `inator-entity-avatar--${frame}`,
      `inator-entity-avatar--${tone}`,
    ]"
    :style="avatarStyle"
    role="img"
    :aria-label="alt || name || 'Avatar'"
  >
    <img
      v-if="showImage"
      class="inator-entity-avatar__image"
      :src="src"
      alt=""
      aria-hidden="true"
      @error="imageFailed = true"
    >
    <span v-else class="inator-entity-avatar__initials" aria-hidden="true">{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  name?: string
  initials?: string
  src?: string
  alt?: string
  size?: number | 'sm' | 'md' | 'lg'
  /** Whose avatar it is, which decides its shape over `shape`: a person (`user`) round, a workspace a rounded square. */
  kind?: 'user' | 'workspace'
  shape?: 'circle' | 'rounded'
  tone?: 'neutral' | 'brand'
  color?: string
}>(), {
  name: '',
  initials: '',
  src: '',
  alt: '',
  size: 'md',
  shape: 'circle',
  tone: 'neutral',
  color: '',
})

const imageFailed = ref(false)
const frame = computed(() => (props.kind === 'user' ? 'circle' : props.kind === 'workspace' ? 'rounded' : props.shape))

watch(() => props.src, () => {
  imageFailed.value = false
})

const pixelSize = computed(() => {
  if (typeof props.size === 'number') {
    return Number.isFinite(props.size) && props.size > 0 ? props.size : 36
  }
  return { sm: 28, md: 36, lg: 44 }[props.size]
})

const avatarStyle = computed(() => ({
  '--inator-entity-avatar-size': `${pixelSize.value}px`,
  '--inator-entity-avatar-font-size': `${Math.max(10, Math.round(pixelSize.value * .36))}px`,
  ...(props.color ? { '--inator-entity-avatar-color': props.color } : {}),
}))

const showImage = computed(() => Boolean(props.src) && !imageFailed.value)

const initials = computed(() => {
  if (props.initials.trim()) return Array.from(props.initials.trim()).slice(0, 3).join('').toUpperCase()
  const parts = props.name.trim().split(/\s+/).filter(Boolean)
  if (parts.length > 1) {
    return `${Array.from(parts[0] ?? '')[0] ?? ''}${Array.from(parts.at(-1) ?? '')[0] ?? ''}`.toUpperCase()
  }
  return Array.from(parts[0] ?? '?').slice(0, 2).join('').toUpperCase()
})
</script>

<style>
.inator-entity-avatar {
  --inator-entity-avatar-active-color: var(--inator-entity-avatar-color, var(--inator-entity-avatar-tone));
  display: inline-grid;
  width: var(--inator-entity-avatar-size);
  height: var(--inator-entity-avatar-size);
  flex: 0 0 var(--inator-entity-avatar-size);
  place-items: center;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--inator-entity-avatar-active-color) 30%, transparent);
  background: color-mix(in srgb, var(--inator-entity-avatar-active-color) 11%, var(--color-surface-1, #1d1d20));
  color: var(--inator-entity-avatar-active-color);
  user-select: none;
}

.inator-entity-avatar--neutral { --inator-entity-avatar-tone: var(--color-text-muted, #a0a0a8); }
.inator-entity-avatar--brand { --inator-entity-avatar-tone: var(--color-brand, var(--inator-color-text-muted)); }
.inator-entity-avatar--circle { border-radius: 999px; }
.inator-entity-avatar--rounded { border-radius: max(7px, calc(var(--inator-entity-avatar-size) * .24)); }

.inator-entity-avatar__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Untracked: letter-spacing goes after the last letter too and pulls
   the initials left of the middle. */
.inator-entity-avatar__initials {
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-entity-avatar-font-size);
  font-weight: 700;
  line-height: 1;
}
</style>
