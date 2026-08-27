<script setup lang="ts">
import { useRouter } from 'vue-router'

import ActionButton from './ActionButton.vue'
import EmptyState from './EmptyState.vue'
import PageCard from './PageCard.vue'
import PageHeader from './PageHeader.vue'
import PageShell from './PageShell.vue'
import SoftButton from './SoftButton.vue'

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

const router = useRouter()
</script>

<template>
  <PageShell>
    <PageHeader :title="title" />
    <PageCard>
      <EmptyState :title="emptyTitle" :description="description">
        <template #actions>
          <slot name="actions">
            <SoftButton v-if="showBack" @click="router.back()">
              {{ backLabel }}
            </SoftButton>
            <ActionButton @click="router.push(homePath)">
              {{ homeLabel }}
            </ActionButton>
          </slot>
        </template>
      </EmptyState>
    </PageCard>
  </PageShell>
</template>
