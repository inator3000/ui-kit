<template>
  <PageShell>
    <PageHeader :title="title" />
    <Card>
      <EmptyState :title="emptyTitle" :description="description">
        <template #actions>
          <slot name="actions">
            <Button v-if="showBack" @click="router?.back()">{{ backLabel }}</Button>
            <Button variant="primary" :to="homePath">{{ homeLabel }}</Button>
          </slot>
        </template>
      </EmptyState>
    </Card>
  </PageShell>
</template>

<script setup lang="ts">
// The page for a path no route has: the root `NotFoundPage` on the v2 page
// frame. A `PageShell` with the page's `PageHeader` (`title`) and one `Card`
// holding an `EmptyState` (`emptyTitle`, `description`), whose actions are
// "Go back" (the browser's history, `showBack`) and the way home, a primary
// link to `homePath` ("Dashboard"); `#actions` replaces both. The props and
// their words are the root's.
import { useRouter } from 'vue-router'
import Button from './Button.vue'
import Card from './Card.vue'
import EmptyState from './EmptyState.vue'
import PageHeader from './PageHeader.vue'
import PageShell from './PageShell.vue'

withDefaults(defineProps<{
  title?: string
  emptyTitle?: string
  description?: string
  backLabel?: string
  homeLabel?: string
  homePath?: string
  showBack?: boolean
}>(), {
  title: 'Page not found',
  emptyTitle: 'Nothing lives here',
  description: 'The link may be outdated or mistyped.',
  backLabel: 'Go back',
  homeLabel: 'Dashboard',
  homePath: '/',
  showBack: true,
})

defineSlots<{
  /** In place of Go back and the way home. */
  actions?(): unknown
}>()

// Optional: the page outside an application's router still renders.
const router = useRouter() as ReturnType<typeof useRouter> | undefined
</script>
