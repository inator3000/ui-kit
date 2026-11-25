<template>
  <Card class="ik-account" :aria-label="ariaLabel">
    <div class="ik-account__body">
      <div class="ik-account__identity">
        <div class="ik-account__avatar" aria-hidden="true">
          <slot name="avatar">
            <EntityAvatar :name="username || 'IN'" :src="avatarSrc" :size="44" kind="user" tone="brand" />
          </slot>
        </div>
        <div class="ik-account__copy">
          <div class="ik-account__caption">{{ caption }}</div>
          <h2 class="ik-account__username"><slot name="username">{{ username }}</slot></h2>
          <p v-if="secondary || $slots.secondary" class="ik-account__secondary">
            <slot name="secondary">{{ secondary }}</slot>
          </p>
          <div v-if="$slots.meta" class="ik-account__meta"><slot name="meta" /></div>
        </div>
      </div>
      <div v-if="$slots.actions" class="ik-account__actions">
        <slot name="actions" />
      </div>
    </div>
  </Card>
</template>

<script setup lang="ts">
// Who is signed in, first on a Settings page: a `Card` with the account's
// picture (a 44px round `EntityAvatar` in the brand colour, the initials
// of `username` where there is none) beside "Signed in as" (`caption`), the
// username as the card's heading, `secondary` (an email) and a `#meta` line
// in the monospace under it, and `#actions` (Change password, Sign out) at
// the right end. On a phone the actions take a row of their own under the
// identity, each button at least its words wide and sharing the rest, so
// two of them leave the username its room and no label is cut. The card's
// step above and below, the inset at the
// sides; named `ariaLabel` ("Account") for a screen reader.
import Card from './Card.vue'
import EntityAvatar from './EntityAvatar.vue'

withDefaults(defineProps<{
  username: string
  /** The small line over the username. */
  caption?: string
  /** An email or another identity under the username. */
  secondary?: string
  avatarSrc?: string
  /** The card's accessible name. */
  ariaLabel?: string
}>(), {
  caption: 'Signed in as',
  secondary: '',
  avatarSrc: '',
  ariaLabel: 'Account',
})

defineSlots<{
  /** A picture of the application's own, in the 44px frame. */
  avatar?(): unknown
  username?(): unknown
  secondary?(): unknown
  /** A line of figures under the identity, in the monospace ("member since 2024"). */
  meta?(): unknown
  /** Buttons at the right end: Change password first, then Sign out. */
  actions?(): unknown
}>()
</script>

<style>
.ik-account__body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-width: 0;
  padding: var(--ik-card-step) var(--ik-card-inset);
}

.ik-account__identity {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.ik-account__avatar {
  display: grid;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  place-items: center;
  overflow: hidden;
  border-radius: 11px;
}

.ik-account__avatar > :not(.ik-avatar) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* An avatar draws its own frame, round for a person: the place clips only
   an application's own picture to its rounded square, never an avatar, and
   is as large as the avatar, so the copy keeps its gap beside a wider one. */
.ik-account__avatar:has(> .ik-avatar) {
  flex: none;
  width: auto;
  height: auto;
  overflow: visible;
  border-radius: 0;
}

.ik-account__copy {
  min-width: 0;
}

.ik-account__caption {
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 1.3;
}

.ik-account__username {
  margin: 3px 0 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-account__secondary {
  margin: 3px 0 0;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.45;
}

.ik-account__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: 6px;
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono);
  font-size: 11px;
}

.ik-account__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 767px) {
  .ik-account__body {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
  }

  /* Each button at least its words wide, sharing the row's rest; two that
     do not fit go onto two rows, nothing is cut. */
  .ik-account__actions > * {
    flex: 1 1 max-content;
    min-width: 0;
  }

  .ik-account__username {
    white-space: normal;
  }
}
</style>
