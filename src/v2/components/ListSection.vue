<template>
  <section class="ik-list-section">
    <header v-if="title || count !== undefined || note" class="ik-list-section__head">
      <span v-if="title" class="ik-list-section__title">{{ title }}</span>
      <span v-if="count !== undefined" class="ik-list-section__count">{{ count }}</span>
      <span v-if="note" class="ik-list-section__note">{{ note }}</span>
    </header>
    <div class="ik-list-section__frame">
      <CardRows v-if="slots.default">
        <slot />
      </CardRows>
      <p v-if="slots.empty" class="ik-list-section__empty"><slot name="empty" /></p>
    </div>
  </section>
</template>

<script setup lang="ts">
// A group of rows to pick from (a picker's "Already inside", "Other
// things"): a heading line with the title, a count beside it and a note at
// the right edge, then the rows in a frame of their own (a border, a 12px
// radius), their text 14px in. `#empty` is the line the frame shows when the
// group has no rows.
import { useSlots } from 'vue'
import CardRows from './CardRows.vue'

withDefaults(defineProps<{
  title?: string
  count?: number | string
  /** At the right edge, quieter: what the group is ("allowed, with a warning"). */
  note?: string
}>(), {
  title: '',
  count: undefined,
  note: '',
})
const slots = useSlots()
</script>

<style>
.ik-list-section {
  --ik-list-section-inset: 14px;
  display: grid;
  gap: 6px;
  min-width: 0;
}

.ik-list-section__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.ik-list-section__title {
  color: var(--color-text-strong);
  font-size: 14.5px;
  font-weight: 600;
}

.ik-list-section__count {
  color: var(--color-text-dim);
  font-family: var(--ik-font-mono, ui-monospace, monospace);
  font-size: 12.5px;
}

.ik-list-section__note {
  margin-left: auto;
  overflow: hidden;
  color: var(--color-text-dim);
  font-size: 12px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-list-section__frame {
  --ik-card-inset: var(--ik-list-section-inset);
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.ik-list-section__empty {
  margin: 0;
  padding: 12px var(--ik-list-section-inset);
  color: var(--color-text-muted);
  font-size: 13.5px;
}
</style>
