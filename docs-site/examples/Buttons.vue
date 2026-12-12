<script setup lang="ts">
import { Button } from '@inator3000/ui-kit/v2'

// The four looks and two tones, at the three sizes (quiet framed for an
// action in a row or a card, ghost frameless for a trigger in a heading or a
// toolbar); a link to another site
// in a button's look (`href`, a new tab, `nofollow`).
</script>

<template>
  <div style="display: grid; gap: 14px">
    <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
      <Button variant="primary">Save</Button>
      <Button>Cancel</Button>
      <Button variant="quiet">Undo</Button>
      <Button variant="ghost">Select all 214</Button>
      <Button variant="primary" tone="danger">Delete</Button>
      <Button tone="danger">Remove</Button>
      <Button variant="primary" loading>Saving</Button>
      <Button disabled>Disabled</Button>
    </div>
    <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
      <Button size="small">Small</Button>
      <Button size="medium">Medium</Button>
      <Button size="large">Large</Button>
      <Button size="small" icon-only aria-label="Edit">
        <template #icon>
          <svg viewBox="0 0 16 16"><path d="M11.5 2.5l2 2L5 13H3v-2z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" /></svg>
        </template>
      </Button>
    </div>
    <div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center">
      <Button variant="primary" size="large" href="https://example.com/" new-tab nofollow>
        Buy at example.com <span aria-hidden="true">↗</span>
      </Button>
    </div>
  </div>
</template>
