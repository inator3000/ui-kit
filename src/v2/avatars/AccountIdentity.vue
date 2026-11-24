<template>
  <span class="ik-account-identity" :class="[`ik-account-identity--${state}`, { 'ik-account-identity--two-lines': hasSub }]" :style="{ '--ik-account-identity-size': `${pixels}px` }">
    <span v-if="state === 'pending'" class="ik-account-identity__avatar ik-account-identity__pending" aria-hidden="true">{{ initial }}</span>
    <span v-else-if="avatar" class="ik-account-identity__avatar" aria-hidden="true"><AccountAvatar :name="name" :url="url" :size="pixels" /></span>
    <span class="ik-account-identity__text">
      <span class="ik-account-identity__line">
        <span class="ik-account-identity__name" :title="name">{{ name }}</span>
        <span v-if="you" class="ik-account-identity__you">{{ youLabel }}</span>
        <ToneChip v-if="state === 'disabled'" class="ik-account-identity__state" tone="danger" compact>{{ disabledLabel }}</ToneChip>
        <ToneChip v-else-if="state === 'pending'" class="ik-account-identity__state" tone="warning" compact>{{ pendingLabel }}</ToneChip>
        <slot name="chips" />
      </span>
      <span v-if="hasSub" class="ik-account-identity__sub"><slot name="sub">{{ sub }}</slot></span>
    </span>
  </span>
</template>

<script setup lang="ts">
// A person where a list shows one: their avatar (always round, as every
// `AccountAvatar`), the name cut with an ellipsis (whole in its tooltip),
// "you" beside your own, the account's state, and an optional sub-line
// (`sub` or `#sub`: a role, "joined 3 d ago") under the name. `#chips`
// adds the page's own chips after the state's.
//
// States: `active`; `disabled`, the avatar and the name muted and a
// "Disabled" chip; `pending`, someone invited who has no account yet: a
// dashed circle with the name's first letter instead of the avatar and a
// "Pending" chip. `avatar: false` leaves the avatar out (a page whose
// application has no pictures), except a pending one's circle.
//
// 24px by default, a table row's and a phone row's; with a sub-line the
// avatar stands beside both lines. The avatar is hidden from a screen
// reader, the name beside it says who it is. It never wraps: inside a
// cell it takes the cell's width, the name shrinking first.
import { computed, useSlots } from 'vue'
import ToneChip from '../components/ToneChip.vue'
import AccountAvatar from './AccountAvatar.vue'
import type { AccountIdentityState } from './avatars'

const props = withDefaults(defineProps<{
  name: string
  /** Their picture: the API's avatar URL (backend-kit `avatars`); the initials without one. */
  url?: string | null
  state?: AccountIdentityState
  /** The signed-in account: `youLabel` beside the name. */
  you?: boolean
  /** A line under the name. */
  sub?: string
  /** False: no avatar (a pending one keeps its circle). */
  avatar?: boolean
  /** The avatar's width and height in px. */
  size?: number
  youLabel?: string
  disabledLabel?: string
  pendingLabel?: string
}>(), {
  url: null,
  state: 'active',
  you: false,
  sub: '',
  avatar: true,
  size: 24,
  youLabel: 'you',
  disabledLabel: 'Disabled',
  pendingLabel: 'Pending',
})

const slots = useSlots()
const hasSub = computed(() => Boolean(props.sub || slots.sub))
const pixels = computed(() => (Number.isFinite(props.size) && props.size > 0 ? props.size : 24))
const initial = computed(() => (Array.from(props.name.trim())[0] ?? '?').toUpperCase())
</script>

<style>
.ik-account-identity {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  vertical-align: middle;
}

.ik-account-identity__avatar {
  display: inline-flex;
  flex: none;
}

/* Someone invited: a dashed circle with their first letter, as wide as an avatar. */
.ik-account-identity__pending {
  box-sizing: border-box;
  width: var(--ik-account-identity-size);
  height: var(--ik-account-identity-size);
  align-items: center;
  justify-content: center;
  border: 1px dashed color-mix(in srgb, var(--color-text-muted, #a0a0a8) 70%, transparent);
  border-radius: 999px;
  color: var(--color-text-muted, #a0a0a8);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, Menlo, monospace);
  font-size: calc(var(--ik-account-identity-size) * .42);
  font-weight: 700;
  line-height: 1;
}

.ik-account-identity__text {
  display: grid;
  min-width: 0;
}

.ik-account-identity__line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ik-account-identity__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* "you", as the kit's credential row's tag. */
.ik-account-identity__you {
  padding: 0 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, .07);
  color: var(--color-text-muted, #a0a0a8);
  font-size: 11px;
  font-weight: 500;
  line-height: 17px;
}

.ik-account-identity__sub {
  overflow: hidden;
  color: var(--color-text-muted, #a0a0a8);
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Disabled and pending: the person greyed, the chip saying why. */
.ik-account-identity--disabled .ik-account-identity__name,
.ik-account-identity--pending .ik-account-identity__name { color: var(--color-text-muted, #a0a0a8); }
.ik-account-identity--disabled .ik-account-identity__avatar { opacity: .45; filter: grayscale(1); }
</style>
