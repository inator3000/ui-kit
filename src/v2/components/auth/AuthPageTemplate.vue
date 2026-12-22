<template>
  <div class="ik-auth">
    <slot name="background" />

    <div class="ik-auth__center">
      <Card class="ik-auth__card" :aria-labelledby="titleText ? titleId : undefined">
        <header class="ik-auth__head">
          <InatorLogo class="ik-auth__logo" :name="logoName" :size="22" />
          <div v-if="eyebrowText" class="ik-auth__eyebrow">{{ eyebrowText }}</div>
          <h1 v-if="titleText" :id="titleId" class="ik-auth__title">{{ titleText }}</h1>
          <p v-if="description" class="ik-auth__description">{{ description }}</p>
        </header>

        <slot />

        <footer v-if="slots.footer" class="ik-auth__footer">
          <slot name="footer" />
        </footer>
      </Card>
    </div>

    <footer class="ik-auth__credits">
      <BrandFooter />
    </footer>
  </div>
</template>

<script setup lang="ts">
// A public sign-in or create-account page: a stage the viewport's height
// (`--ik-auth-min-height`, 100dvh) in the page's background, the
// `#background` (an `AuthBackdrop`) behind everything, a card centred in
// what is left above the credits (`BrandFooter`, 24px from the bottom).
//
// The card is the v2 `Card` (its surface, frame and 14px corners) with a
// glass blur and a drop shadow, 340px wide and never closer than 32px to
// the stage's sides (326px on a 390px phone), 24px in at the top, 26px at
// the sides, 22px at the bottom. Its head is centred: the 22px
// `InatorLogo` of `logoName` (a box of its own height, no taller line),
// the eyebrow (12px monospace capitals on a 19.2px line, 6px under the
// logo), the `<h1>` title (18px, 14px under them) naming the card, the
// description (13px, 6px under it); 18px to the form in the default slot;
// the `#footer` line (a link to the other page, not underlined until
// hovered) 16px under it, 13px on a 20.8px line, muted, links in the brand
// colour. The head and the footer have the root template's heights, so the
// sign-in card is the root's 375px.
//
// `mode` gives the eyebrow and title their words: "sign in" · "Welcome
// back", "create account" · "Create your account"; `eyebrow` and `title`
// say otherwise (`eyebrow=""` hides it). `description` is the root's
// `tagline` and wraps rather than being cut. Not ported: `backdrop` (the
// kit's nine arts: an `AuthBackdrop` in `#background` with the
// application's own), `logoSize`, `logoColor`, `#brand` (nobody passed
// them), `AuthLayout` (this page with no `#background` is it).
import { computed, useId, useSlots } from 'vue'
import BrandFooter from '../BrandFooter.vue'
import Card from '../Card.vue'
import InatorLogo from '../InatorLogo.vue'
import { installInputModality } from '../../modality'
import { installSubmitShortcut } from '../../submitShortcut'

const props = withDefaults(defineProps<{
  /** The application's prefix in the logo: "Thing". */
  logoName: string
  mode?: 'login' | 'register'
  /** Over the title; `''` hides it. By default the mode's. */
  eyebrow?: string
  /** The card's heading; by default the mode's. */
  title?: string
  /** A line under the title: what waits behind the door. */
  description?: string
}>(), {
  mode: undefined,
  eyebrow: undefined,
  title: undefined,
  description: '',
})

defineSlots<{
  /** Behind the stage: an `AuthBackdrop` with the application's art. */
  background?(): unknown
  /** The form. */
  default?(): unknown
  /** Under the form: "no account? use an invite". */
  footer?(): unknown
}>()

const slots = useSlots()
const titleId = useId()
const eyebrowText = computed(() => props.eyebrow ?? (props.mode === 'register' ? 'create account' : props.mode === 'login' ? 'sign in' : ''))
const titleText = computed(() => props.title ?? (props.mode === 'register' ? 'Create your account' : props.mode === 'login' ? 'Welcome back' : ''))

// The focus rings are the keyboard's, not a clicked element's (modality.ts).
installInputModality()
installSubmitShortcut()
</script>

<style>
.ik-auth {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  min-height: var(--ik-auth-min-height, 100vh);
  min-height: var(--ik-auth-min-height, 100dvh);
  overflow-x: hidden;
  background: var(--color-bg, var(--color-surface-0, #18181c));
}

.ik-auth__center {
  position: relative;
  z-index: 1;
  display: grid;
  /* One column as wide as the stage less its padding, so the card's
     `max-width: 100%` holds it 32px from a phone's sides. */
  grid-template-columns: minmax(0, 1fr);
  place-items: center;
  flex: 1 0 auto;
  box-sizing: border-box;
  padding: 32px 32px 16px;
}

.ik-auth__card.ik-card {
  box-sizing: border-box;
  width: 340px;
  max-width: 100%;
  padding: 24px 26px 22px;
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
  box-shadow:
    0 16px 40px rgba(0, 0, 0, .4),
    0 4px 12px rgba(0, 0, 0, .25),
    inset 0 1px 0 rgba(255, 255, 255, .04);
}

.ik-auth__head {
  margin-bottom: 18px;
  text-align: center;
}

/* A block as tall as the wordmark: inline, it stood on a line 1.2px taller. */
.ik-auth__logo.ik-logo {
  display: flex;
  width: fit-content;
  margin-inline: auto;
}

.ik-auth__eyebrow {
  margin-top: 6px;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 1.5px;
  line-height: 1.6;
  text-transform: uppercase;
}

.ik-auth__title {
  margin: 14px 0 0;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.3px;
  line-height: 1.3;
}

.ik-auth__description {
  margin: 6px 0 0;
  color: var(--color-text-dim, var(--color-text-muted));
  font-size: 13px;
  line-height: 1.5;
}

.ik-auth__footer {
  margin-top: 16px;
  color: var(--color-text-dim, var(--color-text-muted));
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

.ik-auth__footer a {
  color: var(--color-brand, var(--color-text));
  text-decoration: none;
}

.ik-auth__footer a:hover { text-decoration: underline; }

.ik-auth__footer a:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 80%, transparent);
  outline-offset: 2px;
  border-radius: 3px;
}

.ik-auth__credits {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  box-sizing: border-box;
  padding: 0 24px 24px;
}
</style>
