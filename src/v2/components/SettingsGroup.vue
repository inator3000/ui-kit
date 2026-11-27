<template>
  <section class="ik-settings-group" :class="`ik-settings-group--${tone}`" :data-settings-anchor="anchor || undefined" :aria-labelledby="title || $slots.title ? headingId : undefined">
    <header v-if="title || $slots.title || count !== undefined || $slots.actions" class="ik-settings-group__head">
      <div class="ik-settings-group__heading">
        <h4 :id="headingId" v-cut-title class="ik-settings-group__title"><slot name="title">{{ title }}</slot></h4>
        <span v-if="count !== undefined" class="ik-settings-group__count">{{ count }}</span>
      </div>
      <div v-if="$slots.actions" class="ik-settings-group__actions"><slot name="actions" /></div>
    </header>
    <p v-if="description" class="ik-settings-group__description">{{ description }}</p>
    <div v-if="$slots.default || $slots.empty" class="ik-settings-group__frame">
      <CardRows v-if="$slots.default"><slot /></CardRows>
      <p v-else class="ik-settings-group__empty"><slot name="empty" /></p>
    </div>
  </section>
</template>

<script setup lang="ts">
// A group of settings inside a `SettingsDialog` (or any dialog): a heading
// line (the title, a count beside it in the monospace, `#actions` at its
// right end: an Invite button; when the title, the count and the actions
// do not fit on one line, the actions go under the title, still at the
// end, whole rather than squeezed; the count stays beside the title) and the rows (`SettingsRow`s) in a frame of
// their own, as `ListSection` frames a picker's rows: a border, a 12px
// radius, the rows' text 14px in, no line between them. `#empty` is the
// line the frame shows when there are no rows. `tone="danger"`: the title
// and the frame in the danger colour, for what cannot be undone
// (`SettingsDangerZone`). A `<section>` named by its heading.
import { useId } from 'vue'
import { vCutTitle } from '../cutTitle'
import CardRows from './CardRows.vue'

withDefaults(defineProps<{
  title?: string
  /** Beside the title, quieter: how many rows ("3"). */
  count?: number | string
  /** A line under the heading, muted. */
  description?: string
  tone?: 'neutral' | 'danger'
  /** Its place in a settings link (`settingsLink`), as a `SettingsRow`'s `anchor`. */
  anchor?: string
}>(), {
  title: '',
  anchor: '',
  count: undefined,
  description: '',
  tone: 'neutral',
})

defineSlots<{
  /** The rows: `SettingsRow`s. */
  default?(): unknown
  title?(): unknown
  /** At the heading's right end: a small Button. */
  actions?(): unknown
  /** The frame's line when there are no rows. */
  empty?(): unknown
}>()

const headingId = useId()
</script>

<style>
.ik-settings-group {
  --ik-settings-group-inset: 14px;
  --ik-settings-group-tone: var(--color-border);
  display: grid;
  gap: 8px;
  min-width: 0;
}

.ik-settings-group--danger {
  --ik-settings-group-tone: color-mix(in srgb, var(--color-danger, var(--color-error, #ff8fa1)) 42%, var(--color-border));
}

/* The actions stay whole: when they do not fit beside the title they go
   under it, at the head's end. */
.ik-settings-group__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
  min-height: 28px;
}

/* The title and its count, together on one line; a title wider than the
   head is cut, the count stays. */
.ik-settings-group__heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* A label (a workspace's name): one line, cut with an ellipsis, whole in its tooltip. */
.ik-settings-group__title {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--color-text-strong);
  font-size: 14.5px;
  font-weight: 600;
  line-height: 1.35;
}

.ik-settings-group--danger .ik-settings-group__title {
  color: var(--color-danger, var(--color-error, #ff8fa1));
}

.ik-settings-group__count {
  flex: none;
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-size: 12.5px;
}

.ik-settings-group__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-left: auto;
}

.ik-settings-group__description {
  margin: -4px 0 0;
  overflow-wrap: anywhere;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.45;
}

.ik-settings-group__frame {
  --ik-card-inset: var(--ik-settings-group-inset);
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--ik-settings-group-tone);
  border-radius: 12px;
}

.ik-settings-group__empty {
  margin: 0;
  padding: 12px var(--ik-settings-group-inset);
  color: var(--color-text-muted);
  font-size: 13.5px;
}
</style>
