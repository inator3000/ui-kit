<template>
  <span
    class="ik-icon"
    :style="size ? { '--ik-icon-size': `${size}px` } : undefined"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  ><component :is="icons[name]" v-if="name && icons[name]" v-bind="name === 'battery' && level !== undefined ? { level } : {}" /><slot v-else /></span>
</template>

<script setup lang="ts">
// A glyph in the text: an inline box the size of the type (or `size` px)
// around the kit's glyph for `name` (`<Icon name="edit" />`, from `icons`)
// or an `<svg>` in the default slot, drawn in the current colour and sat on
// the baseline as a letter would be. Decorative unless it has a `label`,
// which names it for a screen reader; beside its own words (a chevron
// before a name) leave it unnamed.
import { icons, type IconName } from '../icons/icons'

defineProps<{
  /** What the glyph means: one of `icons`. Without it, the `<svg>` in the default slot. */
  name?: IconName
  /** Width and height in px; without it the glyph is 1em of the surrounding text. */
  size?: number
  /** The glyph's name when it stands alone; a labelled icon is `role="img"`. */
  label?: string
  /**
   * The `battery`'s charge, 0 to 100: its body filled that far (empty
   * without one). No other glyph has a level; it is ignored on them.
   */
  level?: number
}>()
</script>

<style>
.ik-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: content-box;
  width: 1em;
  height: 1em;
  font-size: var(--ik-icon-size, 1em);
  line-height: 1;
  vertical-align: -0.15em;
  color: inherit;
}

.ik-icon > svg {
  width: 100%;
  height: 100%;
  fill: currentColor;
}
</style>
