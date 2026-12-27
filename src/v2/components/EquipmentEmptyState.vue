<template>
  <section class="ik-equipment-empty">
    <div class="ik-equipment-empty__body">
      <div class="ik-equipment-empty__visual" aria-hidden="true">
        <span class="ik-equipment-empty__ring ik-equipment-empty__ring--outer" />
        <span class="ik-equipment-empty__ring ik-equipment-empty__ring--inner" />
        <span class="ik-equipment-empty__icon"><slot name="icon"><EquipmentDeviceGlyph /></slot></span>
      </div>
      <div class="ik-equipment-empty__content">
        <div v-if="!readonly" class="ik-equipment-empty__eyebrow">{{ eyebrow }}</div>
        <h2 class="ik-equipment-empty__title">{{ readonly ? 'No equipment yet' : title }}</h2>
        <p v-if="!readonly" class="ik-equipment-empty__text">{{ text }}</p>
        <div v-if="kinds.length && !readonly" class="ik-equipment-empty__kinds">
          <span v-for="kind in kinds" :key="kind">{{ kind }}</span>
        </div>
        <Button v-if="!readonly" variant="primary" :disabled="disabled" @click="emit('add')">
          <template #icon><EquipmentPlusGlyph /></template>
          {{ addLabel }}
        </Button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
// The Equipment page with nothing on it yet: a device glyph in rings at the
// left (above where the box is narrow), and what to do at the right: an
// eyebrow, a heading, a line, the kinds of equipment there are (the
// providers' labels) and the one button that adds the first. The two
// columns need 540px; under 560px of the box's own width (a container
// query, not the viewport's: a card's side column on a desktop is as narrow
// as a phone) the visual goes above the words, so nothing is ever cut off
// by the frame. Being a container, it takes its parent's width: give it a
// block or a stretched parent, as `EquipmentPage` and `PageShell` do.
import Button from './Button.vue'
import { EquipmentDeviceGlyph, EquipmentPlusGlyph } from '../equipment/icons'

withDefaults(defineProps<{
  eyebrow?: string
  title?: string
  text?: string
  /** What can be added: the installed providers' labels. */
  kinds?: string[]
  addLabel?: string
  disabled?: boolean
  /** Only to look at: it says there is none, and offers nothing. */
  readonly?: boolean
}>(), {
  eyebrow: 'No equipment yet',
  title: 'Connect your equipment',
  text: 'Add a device to see its live state here, test its connection and read its diagnostics.',
  kinds: () => [],
  addLabel: 'Add equipment',
  disabled: false,
  readonly: false,
})

const emit = defineEmits<{ add: [] }>()
</script>

<style>
.ik-equipment-empty {
  /* An inline-size container has no width of its own: it takes its parent's
     (a block, or a stretched flex or grid item). In a flex row or a
     centring column `width: 100%` asks for the full width and the floor
     holds in a row narrower than 300px; a parent sized to its own content
     (an inline-block, an `auto` grid track) still collapses it: not a
     supported placement (docs/equipment.md). */
  container-type: inline-size;
  width: 100%;
  min-width: min(100%, 300px);
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background:
    linear-gradient(90deg, color-mix(in srgb, var(--color-brand) 4%, transparent), transparent 48%),
    var(--color-surface-1);
}

.ik-equipment-empty__body {
  display: grid;
  grid-template-columns: minmax(220px, .72fr) minmax(320px, 1fr);
  align-items: center;
  min-height: 330px;
}

.ik-equipment-empty__visual {
  position: relative;
  display: grid;
  min-height: 330px;
  place-items: center;
  overflow: hidden;
  border-right: 1px solid var(--color-border);
  background-image:
    linear-gradient(rgb(255 255 255 / 2.5%) 1px, transparent 1px),
    linear-gradient(90deg, rgb(255 255 255 / 2.5%) 1px, transparent 1px);
  background-size: 28px 28px;
}

.ik-equipment-empty__visual::after {
  position: absolute;
  inset: 0;
  content: '';
  background: radial-gradient(circle, color-mix(in srgb, var(--color-brand) 11%, transparent), transparent 57%);
}

.ik-equipment-empty__ring {
  position: absolute;
  z-index: 1;
  border: 1px solid color-mix(in srgb, var(--color-brand) 24%, var(--color-border));
  border-radius: 50%;
}

.ik-equipment-empty__ring--outer {
  width: 174px;
  height: 174px;
  opacity: .35;
}

.ik-equipment-empty__ring--inner {
  width: 112px;
  height: 112px;
  opacity: .7;
}

.ik-equipment-empty__icon {
  position: relative;
  z-index: 2;
  display: grid;
  width: 62px;
  height: 62px;
  place-items: center;
  border-radius: 16px;
  background: var(--color-brand);
  box-shadow: 0 0 34px color-mix(in srgb, var(--color-brand) 20%, transparent);
  color: var(--color-brand-fg, #111);
}

.ik-equipment-empty__icon svg {
  width: 26px;
  height: 26px;
}

.ik-equipment-empty__content {
  max-width: 470px;
  padding: 42px 48px;
}

.ik-equipment-empty__eyebrow {
  margin-bottom: 12px;
  color: var(--color-brand);
  font-family: var(--ik-font-mono, 'JetBrains Mono', ui-monospace, monospace);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .1em;
  text-transform: uppercase;
}

.ik-equipment-empty__title {
  margin: 0;
  color: var(--color-text-strong);
  font-size: clamp(21px, 3.2cqi, 28px);
  line-height: 1.15;
}

.ik-equipment-empty__text {
  max-width: 430px;
  margin: 14px 0 20px;
  color: var(--color-text-muted);
  font-size: 14px;
  line-height: 1.65;
}

.ik-equipment-empty__kinds {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
}

.ik-equipment-empty__kinds span {
  padding: 6px 9px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface-2);
  color: var(--color-text-muted);
  font-size: 12px;
}

@container (max-width: 560px) {
  .ik-equipment-empty__body {
    grid-template-columns: 1fr;
  }

  .ik-equipment-empty__visual {
    min-height: 150px;
    border-right: 0;
    border-bottom: 1px solid var(--color-border);
  }

  .ik-equipment-empty__ring--outer {
    width: 124px;
    height: 124px;
  }

  .ik-equipment-empty__ring--inner {
    width: 82px;
    height: 82px;
  }

  .ik-equipment-empty__icon {
    width: 52px;
    height: 52px;
    border-radius: 14px;
  }

  .ik-equipment-empty__content {
    padding: 26px 22px 28px;
  }
}
</style>
