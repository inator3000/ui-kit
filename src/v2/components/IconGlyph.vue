<template>
  <component :is="icons[drawn.name]" v-if="drawn?.kind === 'icon'" :style="box" />
  <span
    v-else-if="drawn"
    class="ik-icon-emoji"
    :style="box"
    aria-hidden="true"
  ><span class="ik-icon-emoji__char">{{ drawn.text }}</span></span>
</template>

<script setup lang="ts">
// A picked icon (`IconPicker`'s value) drawn where a glyph from `icons`
// would be: a name is that glyph, a bare `<svg>` filling the box its
// context sizes (a card header's 17px, an `Icon`'s 1em); an emoji fills
// the same box at the glyph's visual size. A Lucide glyph's ink is about
// 0.85 of its box (search 14px, camera 15.5px in 17px) and an emoji's art
// fills its em and more (Noto at 15px: 14–17px), so the emoji's em is 0.82
// of the box: 14px in a card header. A value that draws nothing (empty, a
// name the registry no longer has) draws `fallback`, or nothing at all.
// Decorative, as a glyph is: the words beside it name it.
import { computed } from 'vue'
import { icons, type IconName } from '../icons/icons'
import { resolveIcon, type ResolvedIcon } from '../icons/pick'

const props = defineProps<{
  /** A name from `icons` or one emoji, as `IconPicker` stores it. */
  value?: string | null
  /** Drawn when `value` draws nothing: the thing's usual icon. */
  fallback?: IconName | null
  /** The box in px, for a context that sizes none; without it the box is the context's. */
  size?: number
}>()

const box = computed(() => (props.size ? { width: `${props.size}px`, height: `${props.size}px` } : undefined))
const drawn = computed<ResolvedIcon | null>(() =>
  resolveIcon(props.value) ?? (props.fallback ? { kind: 'icon', name: props.fallback } : null))
</script>

<style>
.ik-icon-emoji {
  display: inline-grid;
  flex: none;
  place-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  overflow: visible;
  container-type: size;
  font-family: 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
  font-style: normal;
  font-weight: 400;
  line-height: 1;
}

.ik-icon-emoji__char {
  font-size: 82cqmin;
  line-height: 1;
}
</style>
