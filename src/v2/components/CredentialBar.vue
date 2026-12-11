<script setup lang="ts">
// A strip of a service's credentials, each a label and a value copied with
// one press (`CredentialBarItem`s in the default slot): "Login: jordan
// Password: ****". The items wrap as a row; `#trailing` (a status, a link)
// ends the row, after `trailingLabel` when given, which stays beside it. A
// named group (`ariaLabel`, "Credentials"). The root's `CredentialBar`, the
// same props and slots, framed as v2 draws a field: a 1px line in the
// border colour, 10px corners.
withDefaults(defineProps<{
  ariaLabel?: string
  trailingLabel?: string
}>(), {
  ariaLabel: 'Credentials',
  trailingLabel: '',
})

defineSlots<{
  /** The `CredentialBarItem`s. */
  default?(): unknown
  /** What ends the row: a status, a link. */
  trailing?(): unknown
}>()
</script>

<template>
  <section class="ik-credential-bar" role="group" :aria-label="ariaLabel">
    <div class="ik-credential-bar__items">
      <slot />
    </div>
    <div
      v-if="trailingLabel || $slots.trailing"
      class="ik-credential-bar__trailing"
      :class="{ 'ik-credential-bar__trailing--labelled': trailingLabel }"
    >
      <template v-if="trailingLabel">
        <span class="ik-credential-bar__label">{{ trailingLabel }}:</span>
        <div v-if="$slots.trailing" class="ik-credential-bar__trailing-content">
          <slot name="trailing" />
        </div>
      </template>
      <slot v-else name="trailing" />
    </div>
  </section>
</template>

<style>
.ik-credential-bar {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 8px;
  padding: 6px 12px;
  border: 1px solid var(--color-border, #2a2a2e);
  border-radius: 10px;
  background: var(--color-surface-1, #18181c);
}

.ik-credential-bar__items,
.ik-credential-bar__trailing,
.ik-credential-bar__trailing-content {
  display: flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
}

.ik-credential-bar__items { flex: 1 1 auto; }
.ik-credential-bar__trailing { flex: 0 1 auto; }

/* The trailing label stays beside what it names. */
.ik-credential-bar__trailing--labelled { flex-wrap: nowrap; }

.ik-credential-bar__label {
  color: var(--color-text-muted, #a0a0a8);
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
}
</style>
