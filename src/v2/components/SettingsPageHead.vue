<template>
  <header class="ik-settings-page-head">
    <div class="ik-settings-page-head__row">
      <div v-if="$slots.leading" class="ik-settings-page-head__leading"><slot name="leading" /></div>
      <slot name="heading">
        <h3 class="ik-settings-page-head__title"><slot name="title">{{ title }}</slot></h3>
      </slot>
      <div v-if="$slots.actions" class="ik-settings-page-head__actions"><slot name="actions" /></div>
      <div v-if="$slots.trailing" class="ik-settings-page-head__trailing"><slot name="trailing" /></div>
    </div>
    <p v-if="description || $slots.description" class="ik-settings-page-head__description"><slot name="description">{{ description }}</slot></p>
  </header>
</template>

<script setup lang="ts">
// A settings screen's header: its title, what the screen adds ("+ Create
// token", "+ Invite member", a standard or small `Button`) at the end of
// the title's line, a back and a × around them, and a line of description
// under it. The title's line is one height, a standard Button's (32px), so
// a screen with an action and one without start their content at the same
// place and nothing moves between them; only a title that wraps makes it
// taller. `SettingsDialog` draws its screens' header with it (its
// `#actions` and `#description`); a screen that draws its own header (a
// list with its tools under it) uses it too.
withDefaults(defineProps<{
  title?: string
  description?: string
}>(), { title: '', description: '' })
</script>

<style>
.ik-settings-page-head {
  /* A standard Button's height: the title's line with or without one. */
  --ik-settings-page-head-row: 32px;
  display: grid;
  gap: 4px;
  min-width: 0;
}

.ik-settings-page-head__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  min-height: var(--ik-settings-page-head-row);
}

.ik-settings-page-head__title {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-width: 0;
  margin: 0;
  color: var(--color-text-strong);
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.ik-settings-page-head__leading,
.ik-settings-page-head__actions,
.ik-settings-page-head__trailing {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

/* Prose ("Who can see and change {name}."): a long name wraps anywhere. */
.ik-settings-page-head__description {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--color-text-muted);
  font-size: 13.5px;
  line-height: 19px;
}
</style>
