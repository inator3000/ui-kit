<!--
  AuthBackdrop.vue — the shared frame behind the sign-in and create-account
  pages: the brand glow, a faint tilted field box and the vignette. The
  application draws its own art in the default slot, in --color-brand
  (currentColor); see docs/branding.md. The nine `variant` arts are
  deprecated.
-->
<script setup lang="ts">
export type AuthBackdropVariant =
  | 'dash'
  | 'fitness'
  | 'health'
  | 'mail'
  | 'money'
  | 'movie'
  | 'netrun'
  | 'todo'
  | 'steam'

withDefaults(defineProps<{
  /**
   * @deprecated since 1.14.0: the application draws its own art in the
   * default slot. The nine variants keep working throughout 1.x and 2.x and
   * are removed in 3.0.0.
   */
  variant?: AuthBackdropVariant
  /**
   * How the default slot's art is drawn. `field` (the default): the glyph
   * fields' tilted, faint box. Thin line art drawn over the whole page, as
   * the kit's line variants are: `lines` at the `netrun` network's strength,
   * `trace` at the stronger `health` / `fitness` trace's; neither is tilted.
   */
  art?: 'field' | 'lines' | 'trace'
}>(), {
  variant: undefined,
  art: 'field',
})

const cells = Array.from({ length: 30 }, (_, index) => index)
</script>

<template>
  <div class="ak-auth-backdrop" :class="variant && `ak-auth-backdrop--${variant}`" aria-hidden="true">
    <div class="ak-auth-backdrop__glow" />

    <div v-if="variant === 'money'" class="ak-auth-backdrop__field ak-auth-backdrop__money">
      <span v-for="(glyph, index) in ['$','€','₴','¥','₿','₮','£','₪','₩','¢','$','€','₴','¥','₿','₮','£','₪','₩','¢','$','€','₴','¥','₿','₮','£','₪','₩','¢']" :key="index">{{ glyph }}</span>
    </div>

    <div v-else-if="variant === 'mail'" class="ak-auth-backdrop__field ak-auth-backdrop__mail">
      <span v-for="cell in cells" :key="cell"><i /></span>
    </div>

    <div v-else-if="variant === 'movie'" class="ak-auth-backdrop__field ak-auth-backdrop__movie">
      <span v-for="cell in cells" :key="cell"><i /></span>
    </div>

    <div v-else-if="variant === 'todo'" class="ak-auth-backdrop__field ak-auth-backdrop__todo">
      <span v-for="cell in cells.slice(0, 16)" :key="cell"><i /> <b /></span>
    </div>

    <div v-else-if="variant === 'steam'" class="ak-auth-backdrop__field ak-auth-backdrop__steam">
      <span v-for="cell in cells.slice(0, 24)" :key="cell"><i /></span>
    </div>

    <div v-else-if="variant === 'dash'" class="ak-auth-backdrop__field ak-auth-backdrop__dash">
      <span v-for="cell in cells.slice(0, 20)" :key="cell"><i /><b /><em /></span>
    </div>

    <svg v-else-if="variant === 'fitness' || variant === 'health'" class="ak-auth-backdrop__trace" viewBox="0 0 1440 900" preserveAspectRatio="none">
      <path v-if="variant === 'fitness'" d="M0 492h205l46-86 62 176 57-244 66 154h210l52-65 60 118 55-190 61 137h566" />
      <path v-else d="M0 492h300l38-48 42 97 48-168 54 119h222l42-61 47 110 51-190 55 141h541" />
      <path class="ak-auth-backdrop__trace-ghost" d="M0 620h250l30-25h190l38 42h210l42-31h230l35 22h415" />
    </svg>

    <svg v-else-if="variant" class="ak-auth-backdrop__network" viewBox="0 0 1440 900" preserveAspectRatio="none">
      <g class="ak-auth-backdrop__network-lines">
        <path d="M60 170 320 305 520 150 770 340 1010 150 1370 270" />
        <path d="M120 720 350 570 590 730 820 560 1110 720 1350 545" />
        <path d="M320 305 350 570M520 150 590 730M770 340 820 560M1010 150 1110 720" />
      </g>
      <g class="ak-auth-backdrop__network-nodes">
        <circle cx="60" cy="170" r="8"/><circle cx="320" cy="305" r="11"/><circle cx="520" cy="150" r="7"/>
        <circle cx="770" cy="340" r="12"/><circle cx="1010" cy="150" r="9"/><circle cx="1370" cy="270" r="7"/>
        <circle cx="120" cy="720" r="7"/><circle cx="350" cy="570" r="10"/><circle cx="590" cy="730" r="8"/>
        <circle cx="820" cy="560" r="11"/><circle cx="1110" cy="720" r="9"/><circle cx="1350" cy="545" r="7"/>
      </g>
    </svg>

    <div v-else class="ak-auth-backdrop__art" :class="art === 'field' ? 'ak-auth-backdrop__field' : `ak-auth-backdrop__art--${art}`">
      <slot />
    </div>

    <div class="ak-auth-backdrop__vignette" />
  </div>
</template>

<style scoped>
.ak-auth-backdrop {
  position: absolute;
  inset: 0;
  overflow: hidden;
  color: var(--color-brand, var(--inator-color-text-muted));
  pointer-events: none;
}
.ak-auth-backdrop__glow {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 12%, color-mix(in srgb, currentColor 13%, transparent), transparent 32%),
    radial-gradient(circle at 82% 88%, color-mix(in srgb, currentColor 8%, transparent), transparent 30%);
}
.ak-auth-backdrop__field { position: absolute; inset: -6%; opacity: .075; transform: rotate(-5deg) scale(1.08); }
.ak-auth-backdrop__money { display: grid; grid-template-columns: repeat(10, 1fr); grid-template-rows: repeat(3, 1fr); }
.ak-auth-backdrop__money span { display: grid; place-items: center; font: 700 clamp(38px, 5vw, 72px)/1 'JetBrains Mono', monospace; }
.ak-auth-backdrop__mail { display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(5, 1fr); gap: 28px; }
.ak-auth-backdrop__mail span { position: relative; display: block; border: 3px solid currentColor; border-radius: 8px; }
.ak-auth-backdrop__mail span::before, .ak-auth-backdrop__mail span::after { content: ''; position: absolute; top: 22%; width: 58%; height: 3px; background: currentColor; }
.ak-auth-backdrop__mail span::before { left: 2%; transform: rotate(30deg); transform-origin: left center; }
.ak-auth-backdrop__mail span::after { right: 2%; transform: rotate(-30deg); transform-origin: right center; }
.ak-auth-backdrop__movie { display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(5, 1fr); gap: 16px; }
.ak-auth-backdrop__movie span { position: relative; display: block; border: 7px solid currentColor; border-left-width: 13px; border-right-width: 13px; border-radius: 3px; }
.ak-auth-backdrop__movie span::before, .ak-auth-backdrop__movie span::after { content: ''; position: absolute; left: -10px; right: -10px; height: 4px; background: repeating-linear-gradient(90deg, transparent 0 10px, currentColor 10px 20px); }
.ak-auth-backdrop__movie span::before { top: -6px; }.ak-auth-backdrop__movie span::after { bottom: -6px; }
.ak-auth-backdrop__todo { inset: -10%; display: grid; grid-template-columns: repeat(4, 1fr); gap: 44px 70px; align-content: center; }
.ak-auth-backdrop__todo span { display: grid; grid-template-columns: 28px 1fr; align-items: center; gap: 14px; }
.ak-auth-backdrop__todo i { width: 24px; height: 24px; border: 3px solid currentColor; border-radius: 6px; }
.ak-auth-backdrop__todo b { height: 3px; background: currentColor; border-radius: 99px; box-shadow: 0 13px currentColor; }
.ak-auth-backdrop__steam { display: grid; grid-template-columns: repeat(6, 1fr); grid-template-rows: repeat(4, 1fr); gap: 22px; }
.ak-auth-backdrop__steam span { display: grid; place-items: center; border: 2px solid currentColor; border-radius: 12px; }
.ak-auth-backdrop__steam i { width: 36%; aspect-ratio: 1; border: 5px solid currentColor; border-radius: 50%; box-shadow: 24px 18px 0 -11px currentColor; }
.ak-auth-backdrop__dash { display: grid; grid-template-columns: repeat(5, 1fr); grid-template-rows: repeat(4, 1fr); gap: 18px; }
.ak-auth-backdrop__dash span { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: auto 1fr; gap: 10px; padding: 18px; border: 2px solid currentColor; border-radius: 10px; }
.ak-auth-backdrop__dash i { grid-column: 1 / -1; height: 5px; background: currentColor; border-radius: 99px; }
.ak-auth-backdrop__dash b, .ak-auth-backdrop__dash em { border: 2px solid currentColor; border-radius: 5px; }
.ak-auth-backdrop__trace, .ak-auth-backdrop__network { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; opacity: .13; }
.ak-auth-backdrop__trace path { fill: none; stroke: currentColor; stroke-width: 4; vector-effect: non-scaling-stroke; }
.ak-auth-backdrop__trace .ak-auth-backdrop__trace-ghost { opacity: .28; stroke-width: 2; }
.ak-auth-backdrop__network { opacity: .11; }
.ak-auth-backdrop__network-lines { fill: none; stroke: currentColor; stroke-width: 2; vector-effect: non-scaling-stroke; }
.ak-auth-backdrop__network-nodes { fill: var(--color-bg, #18181c); stroke: currentColor; stroke-width: 3; vector-effect: non-scaling-stroke; }
/* The application's art fills its box (a single child stretches): the field box, or the whole page for line art. */
.ak-auth-backdrop__art { display: grid; }
.ak-auth-backdrop__art--lines, .ak-auth-backdrop__art--trace { position: absolute; inset: 0; overflow: visible; }
.ak-auth-backdrop__art--lines { opacity: .11; }
.ak-auth-backdrop__art--trace { opacity: .13; }
.ak-auth-backdrop__vignette { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 18%, color-mix(in srgb, var(--color-bg, #18181c) 42%, transparent) 58%, var(--color-bg, #18181c) 100%); }
@media (max-width: 640px) {
  .ak-auth-backdrop__field { opacity: .055; }
  .ak-auth-backdrop__mail, .ak-auth-backdrop__movie, .ak-auth-backdrop__steam, .ak-auth-backdrop__dash { grid-template-columns: repeat(4, 1fr); }
}
/* The kit's variants are still; an application's art holds still too when the reader asks for less motion. */
@media (prefers-reduced-motion: reduce) {
  .ak-auth-backdrop__art :deep(*), .ak-auth-backdrop__art :deep(*)::before, .ak-auth-backdrop__art :deep(*)::after {
    animation: none !important;
    transition: none !important;
  }
}
</style>
