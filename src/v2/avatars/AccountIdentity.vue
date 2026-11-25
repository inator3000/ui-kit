<template>
  <span class="ik-account-identity" :class="[`ik-account-identity--${state}`, { 'ik-account-identity--two-lines': hasSub }]" :style="{ '--ik-account-identity-size': `${pixels}px` }">
    <span v-if="state === 'pending'" class="ik-account-identity__avatar ik-account-identity__pending" aria-hidden="true"><component :is="icons.mail" class="ik-account-identity__pending-icon" /></span>
    <span v-else-if="avatar" class="ik-account-identity__avatar" aria-hidden="true"><AccountAvatar :name="name" :url="url" :size="pixels" /></span>
    <span class="ik-account-identity__text">
      <span class="ik-account-identity__line">
        <span class="ik-account-identity__name" :title="name">{{ name }}</span>
        <span v-if="you" class="ik-account-identity__you">{{ youLabel }}</span>
        <ToneChip v-if="stateChip && state === 'disabled'" class="ik-account-identity__state" tone="danger" compact>{{ disabledLabel }}</ToneChip>
        <ToneChip v-else-if="stateChip && state === 'pending'" class="ik-account-identity__state" tone="warning" compact>{{ pendingLabel }}</ToneChip>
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
// "Disabled" chip; `pending`, someone invited who has no account yet: an
// envelope in the muted tone where the avatar would be (not a letter,
// which would read as somebody's initial), the name muted and a "Pending"
// chip. `stateChip: false` leaves the state's chip out where the list
// already says it (rows under a group titled "Pending"); the muted name
// and the envelope stay. `avatar: false` leaves the avatar out (a page
// whose application has no pictures), except a pending one's envelope.
//
// 24px by default, a table row's and a phone row's; with a sub-line the
// avatar stands beside both lines. The avatar and the envelope are hidden
// from a screen reader, the name beside them says who it is. It never wraps: inside a
// cell it takes the cell's width, the name shrinking first.
import { computed, useSlots } from 'vue'
import ToneChip from '../components/ToneChip.vue'
import { icons } from '../icons/icons'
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
  /** False: no avatar (a pending one keeps its envelope). */
  avatar?: boolean
  /** False: no Disabled / Pending chip, for rows under a group whose title already says the state. */
  stateChip?: boolean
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
  stateChip: true,
  size: 24,
  youLabel: 'you',
  disabledLabel: 'Disabled',
  pendingLabel: 'Pending',
})

const slots = useSlots()
const hasSub = computed(() => Boolean(props.sub || slots.sub))
const pixels = computed(() => (Number.isFinite(props.size) && props.size > 0 ? props.size : 24))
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

/* Someone invited: an envelope in the muted tone on a faint round tile, as wide as an avatar. */
.ik-account-identity__pending {
  box-sizing: border-box;
  width: var(--ik-account-identity-size);
  height: var(--ik-account-identity-size);
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-text-muted, #a0a0a8) 14%, transparent);
  color: var(--color-text-muted, #a0a0a8);
}

.ik-account-identity__pending-icon {
  width: 60%;
  height: 60%;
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
