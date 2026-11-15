<script setup lang="ts">
import { CreateOutline, LocationOutline, SwapHorizontalOutline } from '@vicons/ionicons5'
import { ActionMenu, Button, Icon, PageHeader, ToneChip } from '@inator/ui-kit/v2'

// Four headers: an eyebrow over an editor's name with its Save and ⋮; a
// Thing's name with where it lives and its chips under it, icon actions on
// its line; a login as a title, which wraps where it must; a bare one.
// The ⋮ and the icon buttons are quiet in a header (no frame until the
// pointer is on them), and the ⋮ is in the corner: the first header
// declares it before Save, and it is shown after it.
const classMenu = [{ key: 'duplicate', label: 'Duplicate' }, { key: 'delete', label: 'Delete class', tone: 'danger' as const }]
const thingMenu = [{ key: 'print', label: 'Print label' }, { key: 'delete', label: 'Delete', tone: 'danger' as const }]
</script>

<template>
  <div class="ex-headers">
    <PageHeader eyebrow="Class" title="Camera" description="3 fields · 12 things">
      <template #actions>
        <ActionMenu :options="classMenu" aria-label="Class actions" />
        <Button variant="primary">Save changes</Button>
      </template>
    </PageHeader>

    <PageHeader title="Nikon D750">
      <template #meta>
        <span class="ex-path"><Icon :size="14"><LocationOutline /></Icon> Office › Shelf B</span>
        <ToneChip tone="success" dot compact>Active</ToneChip>
        <ToneChip tone="brand" compact>Camera</ToneChip>
      </template>
      <template #actions>
        <Button icon-only aria-label="Move to">
          <template #icon><SwapHorizontalOutline /></template>
        </Button>
        <Button icon-only aria-label="Edit">
          <template #icon><CreateOutline /></template>
        </Button>
        <ActionMenu :options="thingMenu" aria-label="Thing actions" />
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
