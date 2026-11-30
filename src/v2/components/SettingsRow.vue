<template>
  <Row :interactive="false" class="ik-settings-row" :class="`ik-settings-row--${layout}`" :data-settings-anchor="anchor || undefined">
    <template v-if="$slots.leading" #leading>
      <span class="ik-settings-row__leading"><slot name="leading" /></span>
    </template>
    <template v-else-if="$slots.icon" #leading>
      <span class="ik-settings-row__icon" aria-hidden="true"><slot name="icon" /></span>
    </template>
    <div class="ik-settings-row__copy">
      <component
        :is="controlId ? 'label' : 'div'"
        class="ik-settings-row__label"
        :for="controlId || undefined"
      >
        <slot name="label">{{ label }}</slot>
      </component>
      <p v-if="description || $slots.description" class="ik-settings-row__description">
        <slot name="description">{{ description }}</slot>
      </p>
      <div v-if="$slots.meta" class="ik-settings-row__meta"><slot name="meta" /></div>
    </div>
    <!-- The slots are read in the template, where Vue re-renders when a
         conditional `#control` appears or goes; a computed over useSlots()
         would keep the first render's answer. -->
    <div v-if="layout === 'stacked' && ($slots.control || $slots.default)" class="ik-settings-row__control">
      <slot name="control"><slot /></slot>
    </div>
    <template v-if="layout === 'inline' && ($slots.control || $slots.default)" #trailing>
      <div class="ik-settings-row__control"><slot name="control"><slot /></slot></div>
    </template>
  </Row>
</template>

<script setup lang="ts">
// One setting and its control, as a `Row` that only shows (no button, no
// hover underlay): the name in bold with its `description` under it and a
// `#meta` line in the monospace, a 34px `#icon` tile before them (hidden
// from screen readers; `#leading` instead holds a control there, such as
// the account's avatar with its menu), and the
// control at the row's end (`inline`, the default: a toggle, a select, a
// short action) or under the copy, as wide as the row (`stacked`: a form,
// a wide input). `controlId` makes the name a `<label for>` of the
// slotted control, so a click on it focuses the control and names it.
// In a `SettingsSection` the rows are in its `CardRows`, their text on the
// card's inset; no line between them. An `anchor` names it in a settings
// link (`settingsLink`), which opens the page on it. A link in the
// description ("change in Preferences") is a quiet one (`.ik-quiet-link`):
// the line's colour, underlined when pointed at or focused.
import Row from './Row.vue'
import '../styles/quiet-link.css'

withDefaults(defineProps<{
  label: string
  description?: string
  /** The id of the slotted control: the name becomes its `<label>`. */
  controlId?: string
  /** `inline`: the control at the row's end; `stacked`: under the copy, as wide as the row. */
  layout?: 'inline' | 'stacked'
  /**
   * Its place in a settings link: `default-search` in
   * `/settings/general#default-search` (`settingsLink`). Such a link opens
   * the page, scrolls to the row, marks it a moment and focuses its control.
   */
  anchor?: string
}>(), {
  description: '',
  controlId: '',
  layout: 'inline',
  anchor: '',
})

defineSlots<{
  /** The control, when there is no `#control`. */
  default?(): unknown
  control?(): unknown
  /** A glyph in a 34px tile before the name. */
  icon?(): unknown
  /** A control before the name in the icon's place, seen by screen readers (the account's avatar menu). */
  leading?(): unknown
  label?(): unknown
  description?(): unknown
  /** A line of figures under the description, in the monospace. */
  meta?(): unknown
}>()

</script>

<style>
.ik-settings-row {
  --ik-row-gap: 16px;
}

.ik-settings-row__icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 1px solid color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 22%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 9%, transparent);
  color: var(--color-brand, var(--color-text-muted));
  font-size: 18px;
}

/* An avatar in the icon place (a person's, a workspace's) is drawn as
   itself, round or a rounded square, not inside the icon's tile: the place
   keeps its size, so the labels still line up, and loses its frame. */
.ik-settings-row__icon:has(> .ik-avatar) {
  border-color: transparent;
  background: none;
}

.ik-settings-row__leading {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: 34px;
  min-height: 34px;
}

.ik-settings-row__icon svg {
  width: 1em;
  height: 1em;
}

.ik-settings-row__copy {
  min-width: 0;
}

.ik-settings-row__label {
  display: block;
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
}

label.ik-settings-row__label {
  cursor: pointer;
}

.ik-settings-row__description {
  max-width: 62ch;
  margin: 3px 0 0;
  overflow-wrap: anywhere;
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 1.45;
}

.ik-settings-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: 6px;
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono);
  font-size: 11px;
  line-height: 1.4;
}

.ik-settings-row__control {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}

/* A field (a text input, a Select, a ComboBox) is one width in every row, at
   the row's end, so a page's fields line up and the longest currency
   ("UAH · ₴ · Ukrainian Hryvnia") reads whole; a button keeps its own.
   The row's own field only: the control slot's child (a `Field` whose
   control is one is the field, the control filling it; a Field of radios or
   a switch keeps its own size), or its grandchild in a wrapper (a form with
   a Save beside the field). A `Modal` or a `ConfirmDialog` that a
   button in the row opens is a <dialog> in the row's DOM, and a field in it
   (Change password's) keeps the dialog's layout; so does one in a popover. */
.ik-settings-row {
  --ik-settings-control-width: 280px;
}

.ik-settings-row__control > :is(.ik-control, .ik-field:where(:has(> .ik-control))),
.ik-settings-row__control > :where(:not(dialog, [popover], .ik-field)) > .ik-control {
  flex: 0 1 var(--ik-settings-control-width);
  width: var(--ik-settings-control-width);
  max-width: 100%;
  min-width: 0;
}

/* A phone: a row with a field of its own (as above: not one in a dialog its
   button opens) puts it under the label, as wide as the row. */
@media (max-width: 767px) {
  .ik-settings-row--inline:has(> .ik-row__main > .ik-row__trailing > .ik-settings-row__control > .ik-control, > .ik-row__main > .ik-row__trailing > .ik-settings-row__control > :not(dialog, [popover]) > .ik-control) > .ik-row__main {
    grid-template-columns: minmax(0, 1fr);
    row-gap: 10px;
  }

  .ik-settings-row--inline:has(> .ik-row__main > .ik-row__trailing > .ik-settings-row__control > .ik-control, > .ik-row__main > .ik-row__trailing > .ik-settings-row__control > :not(dialog, [popover]) > .ik-control) > .ik-row__main > .ik-row__trailing {
    grid-column: 1 / -1;
  }

  .ik-settings-row--inline:has(> .ik-row__main > .ik-row__trailing > .ik-settings-row__control > .ik-control, > .ik-row__main > .ik-row__trailing > .ik-settings-row__control > :not(dialog, [popover]) > .ik-control) > .ik-row__main > .ik-row__trailing > .ik-settings-row__control {
    justify-content: flex-start;
    width: 100%;
  }

  .ik-settings-row--inline.ik-row--has-leading:has(> .ik-row__main > .ik-row__trailing > .ik-settings-row__control > .ik-control, > .ik-row__main > .ik-row__trailing > .ik-settings-row__control > :not(dialog, [popover]) > .ik-control) > .ik-row__main {
    grid-template-columns: auto minmax(0, 1fr);
  }

  /* The field, and a wrapper it is in with a Save beside it, take the row. */
  .ik-settings-row__control > :is(.ik-control, .ik-field:where(:has(> .ik-control))),
  .ik-settings-row__control > :where(:not(dialog, [popover], .ik-field)) > .ik-control,
  .ik-settings-row__control > :where(:not(dialog, [popover])):has(> .ik-control) {
    flex: 1 1 auto;
    width: auto;
  }
}

/* Stacked: the control under the copy, as wide as the row, 10px below. */
.ik-settings-row--stacked .ik-row__content {
  display: grid;
  gap: 10px;
}

.ik-settings-row--stacked .ik-settings-row__control {
  justify-content: flex-start;
}

.ik-settings-row--stacked .ik-settings-row__control > * {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
