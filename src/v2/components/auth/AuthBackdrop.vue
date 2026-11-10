<template>
  <div class="ik-auth-backdrop" :class="`ik-auth-backdrop--${art}`" aria-hidden="true">
    <div class="ik-auth-backdrop__glow" />
    <div class="ik-auth-backdrop__art">
      <slot />
    </div>
    <div class="ik-auth-backdrop__vignette" />
  </div>
</template>

<script setup lang="ts">
// The frame behind the sign-in and create-account card: the brand glow
// (two radial washes, 13% at the top left, 8% at the bottom right), the
// application's art in the default slot, and a vignette into `--color-bg`.
// The art is drawn in `currentColor`, the brand; cut-outs in
// `var(--color-bg)`. Its single root element stretches over the art's box.
//
// `art` says how the art is drawn:
// - `field` (the default): a field of glyphs in a box 6% past each edge,
//   tilted −5° and scaled 1.08, at opacity .075 (.055 at 640px and below).
// - `lines`: thin line art over the whole page, untilted, at .11.
// - `trace`: the same at .13, for a stronger trace.
//
// The whole frame is `aria-hidden`, takes no pointer events and fills its
// positioned parent (the `AuthPageTemplate`'s stage), behind the card. With
// `prefers-reduced-motion: reduce` it stops the art's animations and
// transitions. Not ported from the root: the nine kit arts (`variant`,
// deprecated since 1.14.0): the application draws its own (docs/branding.md).
withDefaults(defineProps<{
  art?: AuthBackdropArt
}>(), {
  art: 'field',
})
</script>

<script lang="ts">
export type AuthBackdropArt = 'field' | 'lines' | 'trace'
</script>

<style>
.ik-auth-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: var(--color-brand, var(--color-text-muted));
  pointer-events: none;
}

.ik-auth-backdrop__glow {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 12%, color-mix(in srgb, currentColor 13%, transparent), transparent 32%),
    radial-gradient(circle at 82% 88%, color-mix(in srgb, currentColor 8%, transparent), transparent 30%);
}

/* A single child of the art's box stretches over it. */
.ik-auth-backdrop__art {
  position: absolute;
  display: grid;
  overflow: visible;
}

.ik-auth-backdrop--field .ik-auth-backdrop__art {
  inset: -6%;
  opacity: .075;
  transform: rotate(-5deg) scale(1.08);
}

.ik-auth-backdrop--lines .ik-auth-backdrop__art,
.ik-auth-backdrop--trace .ik-auth-backdrop__art {
  inset: 0;
}

.ik-auth-backdrop--lines .ik-auth-backdrop__art { opacity: .11; }
.ik-auth-backdrop--trace .ik-auth-backdrop__art { opacity: .13; }

.ik-auth-backdrop__vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at center, transparent 18%, color-mix(in srgb, var(--color-bg, #18181c) 42%, transparent) 58%, var(--color-bg, #18181c) 100%);
}

@media (max-width: 640px) {
  .ik-auth-backdrop--field .ik-auth-backdrop__art { opacity: .055; }
}

@media (prefers-reduced-motion: reduce) {
  .ik-auth-backdrop__art *,
  .ik-auth-backdrop__art *::before,
  .ik-auth-backdrop__art *::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>
