<!--
  AuthCard.vue — glass card chrome around an auth form.

  props:
    eyebrow:   string  — small uppercase mono label under the brand slot
    headline:  string  — h1 over the form (optional)
    tagline:   string  — supporting line under the headline (optional)

  Slots:
    brand    — your logotype / mark / wordmark (centered above eyebrow)
    default  — the form
    footer   — small text link below the form (e.g. "no account? use an invite")
-->
<template>
  <section class="ak-card">
    <header class="ak-card-head">
      <slot name="brand" />
      <div v-if="eyebrow" class="ak-eyebrow">{{ eyebrow }}</div>
      <h1 v-if="headline" class="ak-headline">{{ headline }}</h1>
      <p v-if="tagline" class="ak-tagline">{{ tagline }}</p>
    </header>

    <slot />

    <footer v-if="$slots.footer" class="ak-card-footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow?: string
  headline?: string
  tagline?: string
}>()
</script>

<style scoped>
.ak-card {
  box-sizing: border-box;
  width: 340px;
  background: var(--color-surface-1, rgba(28,28,32,.78));
  border: 1px solid var(--color-border, rgba(255,255,255,.06));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 24px 26px 22px;
  box-shadow:
    0 16px 40px rgba(0,0,0,.4),
    0 4px 12px  rgba(0,0,0,.25),
    inset 0 1px 0 rgba(255,255,255,.04);
}
.ak-card-head {
  text-align: center;
  margin-bottom: 18px;
}
.ak-eyebrow {
  margin-top: 6px;
  font-family: 'JetBrains Mono', 'Courier New', monospace;
  font-size: var(--inator-font-caption);
  letter-spacing: 1.5px;
  text-transform: uppercase;
  color: var(--color-text-mute, #a0a0a8);
  font-weight: 600;
}
.ak-headline {
  margin: 14px 0 0;
  font-size: var(--inator-font-heading);
  font-weight: 700;
  letter-spacing: -0.3px;
  color: var(--color-text-strong, #e2e3e5);
  line-height: 1.3;
}
.ak-tagline {
  margin: 6px 0 0;
  font-size: var(--inator-font-body);
  color: var(--color-text-dim, #90909a);
  line-height: 1.5;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ak-card-footer {
  text-align: center;
  margin-top: 16px;
  font-size: var(--inator-font-body);
  color: var(--color-text-dim, #90909a);
}
.ak-card-footer :deep(a) {
  color: var(--color-brand, var(--inator-color-text-muted));
  cursor: pointer;
}
</style>
