<template>
  <section
    ref="section"
    class="ik-form-section"
    :class="{ 'ik-form-section--lit': lit, 'ik-form-section--removed': removed }"
    :data-section="name || undefined"
  >
    <div v-if="removed" ref="strip" class="ik-form-section__strip" role="status">
      <span class="ik-form-section__strip-text">
        <strong>{{ title }}</strong>
        {{ removedText }}<template v-if="cleared"> · {{ cleared }}</template>
      </span>
      <Button size="small" variant="quiet" class="ik-form-section__undo" @click="press('undo')">{{ undoLabel }}</Button>
    </div>
    <template v-else>
      <header ref="band" class="ik-form-section__band">
        <h3 class="ik-form-section__title">{{ title }}</h3>
        <div v-if="slots.actions || !fixed" class="ik-form-section__actions">
          <slot name="actions" />
          <CardAction v-if="!fixed" class="ik-form-section__remove" :label="removeLabel || `Remove ${title}`" @click="press('remove')">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /></svg>
          </CardAction>
        </div>
      </header>
      <div class="ik-form-section__body">
        <slot />
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
// One section of a long form, a card of its own: its title on a raised band
// with the section's actions and, unless `fixed`, an × that takes the
// section off (the fields' values go with Save); taken off, it folds to one
// line as tall as the band, saying what Save will clear, with an Undo. The
// pressed control goes away, so focus moves to the one taking its place
// (the press is recorded here: WebKit does not focus a button on a click,
// so focus alone does not tell a press from a change by the form); a change
// from elsewhere (a form's reset, a record loading) leaves focus where it is.
// `lit` outlines it for a moment: the section a card's pencil opened the
// form at; `name` is its `data-section` for that scroll.
import { nextTick, useSlots, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import CardAction from './CardAction.vue'

const props = withDefaults(defineProps<{
  title: string
  /** Folded: Save removes it. */
  removed?: boolean
  /** What the folded line says after the title: "4 values cleared". */
  cleared?: string
  /** Every record has it: no ×. */
  fixed?: boolean
  /** Outlined for a moment. */
  lit?: boolean
  /** Its `data-section`, for a form that scrolls to it. */
  name?: string
  removeLabel?: string
  removedText?: string
  undoLabel?: string
}>(), {
  removed: false,
  cleared: '',
  fixed: false,
  lit: false,
  name: '',
  removeLabel: '',
  removedText: 'will be removed',
  undoLabel: 'Undo',
})
const emit = defineEmits<{ remove: []; undo: [] }>()
const slots = useSlots()
const section = useTemplateRef<HTMLElement>('section')
const strip = useTemplateRef<HTMLElement>('strip')
const band = useTemplateRef<HTMLElement>('band')

// The × or Undo was pressed: a change of `removed` in this turn is its
// answer. A parent that does not answer (asks first, ignores it) leaves no
// press behind, so a later change from elsewhere is not read as one.
let pressed = false
async function press(event: 'remove' | 'undo') {
  pressed = true
  if (event === 'remove') emit('remove')
  else emit('undo')
  await nextTick()
  pressed = false
}

watch(() => props.removed, async (removed, before) => {
  if (removed === before) return
  // Only after a press, or when the control that went away held the focus.
  const moves = pressed || Boolean(section.value?.contains(document.activeElement))
  pressed = false
  if (!moves) return
  await nextTick()
  const root = removed ? strip.value : band.value
  const target = removed
    ? root?.querySelector<HTMLElement>('button')
    : (root?.querySelector<HTMLElement>('.ik-form-section__remove') ?? root?.querySelector<HTMLElement>('button'))
  target?.focus()
})
</script>

<style>
.ik-form-section {
  --ik-form-section-band: 45px;
  --ik-form-section-inset: 20px;
  --ik-form-section-radius: 12px;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--ik-form-section-radius);
  background: var(--color-surface-1);
  scroll-margin-top: 12px;
  outline: 2px solid transparent;
  outline-offset: 3px;
  transition: outline-color .6s ease;
}

.ik-form-section--lit {
  outline-color: color-mix(in srgb, var(--color-brand, var(--color-text-muted)) 45%, transparent);
  transition: none;
}

/* The band: the title and the × (29px with its chrome) with 8px above and below. */
.ik-form-section__band,
.ik-form-section__strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: var(--ik-form-section-band);
  padding: 8px var(--ik-form-section-inset);
}

.ik-form-section__band {
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-2);
}

.ik-form-section__title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.3;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-form-section__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-right: calc(-1 * var(--ik-card-action-overhang, 6px));
}

.ik-form-section__body {
  padding: 14px var(--ik-form-section-inset) var(--ik-form-section-inset);
}

.ik-form-section__strip-text {
  min-width: 0;
  color: var(--color-text-muted);
  font-size: 13px;
}

.ik-form-section__strip-text strong {
  color: var(--color-text-strong);
  font-weight: 600;
}

/* The text wraps on a phone; the button keeps its word. */
.ik-form-section__undo {
  flex: none;
}

@media (max-width: 767px) {
  .ik-form-section {
    --ik-form-section-inset: 16px;
  }
}
</style>
