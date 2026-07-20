<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  ariaLabel?: string
  avatarSrc?: string
  caption?: string
  initials?: string
  secondary?: string
  username: string
}>(), {
  ariaLabel: 'Account',
  avatarSrc: '',
  caption: 'Signed in as',
  initials: '',
  secondary: '',
})

const fallbackInitials = computed(() => {
  if (props.initials.trim()) return props.initials.trim().slice(0, 3).toUpperCase()
  return props.username.trim().slice(0, 2).toUpperCase() || 'IN'
})
</script>

<template>
  <section class="ak-account-settings" :aria-label="ariaLabel">
    <div class="ak-account-settings__identity">
      <div class="ak-account-settings__avatar" aria-hidden="true">
        <slot name="avatar">
          <img v-if="avatarSrc" :src="avatarSrc" alt="">
          <span v-else>{{ fallbackInitials }}</span>
        </slot>
      </div>

      <div class="ak-account-settings__copy">
        <div class="ak-account-settings__caption">{{ caption }}</div>
        <h2 class="ak-account-settings__username">
          <slot name="username">{{ username }}</slot>
        </h2>
        <p v-if="secondary || $slots.secondary" class="ak-account-settings__secondary">
          <slot name="secondary">{{ secondary }}</slot>
        </p>
        <div v-if="$slots.meta" class="ak-account-settings__meta">
          <slot name="meta" />
        </div>
      </div>
    </div>

    <div v-if="$slots.actions" class="ak-account-settings__actions">
      <slot name="actions" />
    </div>
  </section>
</template>

<style scoped>
.ak-account-settings {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 18px var(--inator-page-card-padding, 20px);
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: var(--inator-page-card-radius, 14px);
  background: var(--color-surface-1, #1d1d20);
}

.ak-account-settings__identity {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 13px;
}

.ak-account-settings__avatar {
  display: grid;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  overflow: hidden;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--color-brand, #7dd3fc) 34%, transparent);
  border-radius: 11px;
  background: color-mix(in srgb, var(--color-brand, #7dd3fc) 11%, transparent);
  color: var(--color-brand, #7dd3fc);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-control, 14px);
  font-weight: 800;
  letter-spacing: .03em;
}

.ak-account-settings__avatar :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ak-account-settings__copy {
  min-width: 0;
}

.ak-account-settings__caption {
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-caption, 12px);
  line-height: 1.3;
}

.ak-account-settings__username {
  overflow: hidden;
  margin: 3px 0 0;
  color: var(--color-text-strong, #e2e3e5);
  font-size: var(--inator-font-heading, 18px);
  font-weight: 650;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ak-account-settings__secondary {
  margin: 3px 0 0;
  color: var(--color-text-muted, #a0a0a8);
  font-size: var(--inator-font-body, 13px);
  line-height: 1.45;
}

.ak-account-settings__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 7px;
  color: var(--color-text-dim, #90909a);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label, 11px);
}

.ak-account-settings__actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 640px) {
  .ak-account-settings {
    align-items: flex-start;
    gap: 14px;
    padding: 15px var(--inator-page-card-padding, 16px);
  }

  .ak-account-settings__avatar {
    flex-basis: 40px;
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }

  .ak-account-settings__username {
    white-space: normal;
  }
}
</style>
