<script setup lang="ts">
import { AddOutline, DocumentTextOutline, EllipsisVerticalOutline } from '@vicons/ionicons5'
import { Card, CardAction, CardHeader, CardRows, Row, RowTile } from '@inator/ui-kit/v2'

const documents = [
  { id: 'a', name: 'invoice-2024-05.pdf', meta: 'Receipt · 125 B · 3 Nov 2026' },
  { id: 'b', name: 'SYS-5019C-MR-manual.pdf', meta: 'Manual · 2.1 MB · 3 Nov 2026' },
  { id: 'c', name: 'warranty-card.pdf', meta: 'Warranty · 88 KB · 3 Nov 2026' },
]
</script>

<template>
  <Card>
    <CardHeader title="Documents" hint="3">
      <template #actions>
        <CardAction label="Add a document"><AddOutline /></CardAction>
      </template>
    </CardHeader>
    <CardRows>
      <Row v-for="doc in documents" :key="doc.id">
        <template #leading>
          <RowTile><DocumentTextOutline /></RowTile>
        </template>
        <span class="name">{{ doc.name }}</span>
        <span class="meta">{{ doc.meta }}</span>
        <template #actions>
          <CardAction :label="`${doc.name} actions`"><EllipsisVerticalOutline /></CardAction>
        </template>
      </Row>
    </CardRows>
  </Card>
</template>

<style scoped>
.name { display: block; overflow: hidden; color: var(--color-text-strong); font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
.meta { display: block; margin-top: 2px; color: var(--color-text-muted); font-size: 12.5px; }
</style>
