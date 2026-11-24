<template>
  <span
    class="ik-avatar"
    :class="[`ik-avatar--${frame}`, `ik-avatar--${tone}`]"
    :style="style"
    role="img"
    :aria-label="alt || name || 'Avatar'"
  >
    <img
      v-if="showImage"
      class="ik-avatar__image"
      :src="src"
      alt=""
      aria-hidden="true"
      @error="failed = true"
    >
    <span v-else class="ik-avatar__initials" aria-hidden="true">{{ initials }}</span>
  </span>
</template>

<script setup lang="ts">
// A person's or a thing's picture in a small round (or rounded) frame, or
// its initials where there is none: the first letters of the first and the
// last word of `name` (two of one word), in the kit's monospace, bold, at
// 36% of the size. `size` px square (36 by default); `rounded` corners at
// 24% of the size, 7px at the least. `kind` decides the shape where it is
// known: a person's avatar is always round, a workspace's always a rounded
// square, whatever `shape` says. The frame and the letters take `tone`
// (the muted text, or the brand) or `color`'s own colour, the fill that
// colour at 11% over the card. An image that fails to load gives way to the
// initials; a new `src` tries again. Named `alt` (or `name`) for a screen
// reader.
import { computed, ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  name?: string
  src?: string
  alt?: string
  /** Width and height in px. */
  size?: number
  /**
   * Whose avatar it is, which decides its shape over `shape`: a person
   * (`user`) is always round, a workspace always a rounded square.
   */
  kind?: 'user' | 'workspace'
  /** The frame when no `kind` is given. */
  shape?: 'circle' | 'rounded'
  tone?: 'neutral' | 'brand'
  /** A CSS colour of the avatar's own, over the tone's. */
  color?: string
}>(), {
  name: '',
  src: '',
  alt: '',
  size: 36,
  shape: 'circle',
  tone: 'neutral',
  color: '',
})

const failed = ref(false)
const frame = computed(() => (props.kind === 'user' ? 'circle' : props.kind === 'workspace' ? 'rounded' : props.shape))
watch(() => props.src, () => { failed.value = false })

const pixels = computed(() => (Number.isFinite(props.size) && props.size > 0 ? props.size : 36))
const style = computed(() => ({
  '--ik-avatar-size': `${pixels.value}px`,
  '--ik-avatar-font-size': `${Math.max(10, Math.round(pixels.value * .36))}px`,
  ...(props.color ? { '--ik-avatar-color': props.color } : {}),
}))

const showImage = computed(() => Boolean(props.src) && !failed.value)

const initials = computed(() => {
  const parts = props.name.trim().split(/\s+/).filter(Boolean)
  if (parts.length > 1) {
    return `${Array.from(parts[0] ?? '')[0] ?? ''}${Array.from(parts.at(-1) ?? '')[0] ?? ''}`.toUpperCase()
  }
  return Array.from(parts[0] ?? '?').slice(0, 2).join('').toUpperCase()
})
</script>

<style>
.ik-avatar {
  --ik-avatar-active-color: var(--ik-avatar-color, var(--ik-avatar-tone));
  display: inline-grid;
  flex: 0 0 var(--ik-avatar-size);
  width: var(--ik-avatar-size);
  height: var(--ik-avatar-size);
  place-items: center;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--ik-avatar-active-color) 30%, transparent);
  background: color-mix(in srgb, var(--ik-avatar-active-color) 11%, var(--color-surface-1, #1d1d20));
  color: var(--ik-avatar-active-color);
  user-select: none;
}

.ik-avatar--neutral { --ik-avatar-tone: var(--color-text-muted, #a0a0a8); }
.ik-avatar--brand { --ik-avatar-tone: var(--color-brand, var(--color-text-muted, #a0a0a8)); }
.ik-avatar--circle { border-radius: 999px; }
.ik-avatar--rounded { border-radius: max(7px, calc(var(--ik-avatar-size) * .24)); }

.ik-avatar__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Untracked: letter-spacing goes after the last letter too and pulls
   the initials left of the middle. */
.ik-avatar__initials {
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: var(--ik-avatar-font-size);
  font-weight: 700;
  line-height: 1;
}
</style>
