<script setup lang="ts">
import { Button, Card, CardHeader, CardRows, DateGroupHeader, Row } from '@inator3000/ui-kit/v2'

const days = [
  { key: 'today', title: 'Today', items: [{ id: 1, name: 'Flat white', meta: '08:12 · Office' }, { id: 2, name: 'Espresso', meta: '11:40 · Office' }] },
  { key: 'mon', title: 'Mon, 9 Nov', items: [{ id: 3, name: 'Cortado', meta: '09:05 · Home' }, { id: 4, name: 'Lungo', meta: '15:30 · Café' }, { id: 5, name: 'Americano', meta: '18:02 · Home' }] },
  { key: 'sun', title: 'Sun, 8 Nov', items: [{ id: 6, name: 'Doppio', meta: '10:20 · Home' }] },
]
</script>

<template>
  <Card>
    <CardHeader title="History" hint="6 cups" />
    <template v-for="day in days" :key="day.key">
      <DateGroupHeader :title="day.title" :count="day.items.length">
        <template v-if="day.key === 'today'" #actions>
          <Button size="small" variant="quiet">Clear</Button>
        </template>
      </DateGroupHeader>
      <CardRows>
        <Row v-for="item in day.items" :key="item.id">
          <span class="name">{{ item.name }}</span>
          <span class="meta">{{ item.meta }}</span>
        </Row>
      </CardRows>
    </template>
  </Card>
</template>

<style scoped>
.name { display: block; color: var(--color-text-strong); font-weight: 600; }
.meta { display: block; margin-top: 2px; color: var(--color-text-muted); font-size: 12.5px; }
</style>
