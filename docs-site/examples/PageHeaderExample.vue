<script setup lang="ts">
import { CreateOutline, EllipsisVerticalOutline, LocationOutline } from '@vicons/ionicons5'
import { Button, Icon, PageHeader, ToneChip } from '@inator/ui-kit/v2'

// Four headers: an eyebrow over an editor's name with its Save and ⋮; a
// Thing's name with where it lives and its chips under it, icon actions on
// its line; a login as a title, which wraps where it must; a bare one.
</script>

<template>
  <div class="ex-headers">
    <PageHeader eyebrow="Class" title="Camera" description="3 fields · 12 things">
      <template #actions>
        <Button variant="primary">Save changes</Button>
        <Button icon-only aria-label="More actions">
          <template #icon><EllipsisVerticalOutline /></template>
        </Button>
      </template>
    </PageHeader>

    <PageHeader title="Nikon D750">
      <template #meta>
        <span class="ex-path"><Icon :size="14"><LocationOutline /></Icon> Office › Shelf B</span>
        <ToneChip tone="success" dot compact>Active</ToneChip>
        <ToneChip tone="brand" compact>Camera</ToneChip>
      </template>
      <template #actions>
        <Button icon-only aria-label="Edit">
          <template #icon><CreateOutline /></template>
        </Button>
        <Button icon-only aria-label="More actions">
          <template #icon><EllipsisVerticalOutline /></template>
        </Button>
      </template>
    </PageHeader>

    <PageHeader
      title="very.long.mailbox.name.for.layout.checks@example-long-domain.test"
      description="A title with no break point wraps anywhere rather than run off a phone."
    />

    <PageHeader title="Settings" />
  </div>
</template>

<style scoped>
.ex-headers {
  display: grid;
  gap: 36px;
}
.ex-path {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--color-text-muted);
  font-size: 13px;
}
</style>
