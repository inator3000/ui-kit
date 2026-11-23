<template>
  <div class="ik-notification-list">
    <div class="ik-notification-list__head">
      <h2 class="ik-notification-list__title">{{ labels.title }}</h2>
      <Button
        v-if="inbox.items.value.some(item => !item.read_at)"
        size="small"
        variant="quiet"
        @click="inbox.markAllRead()"
      >
        {{ labels.markAllRead }}
      </Button>
    </div>
    <InlineNotice v-if="inbox.error.value === 'load'" tone="error">
      {{ labels.loadFailed }}
      <template #actions>
        <Button size="small" @click="inbox.load()">{{ labels.retry }}</Button>
      </template>
    </InlineNotice>
    <Loading v-else-if="inbox.loading.value && !inbox.items.value.length" :label="labels.loading" />
    <p v-else-if="!inbox.items.value.length" class="ik-notification-list__empty">{{ labels.empty }}</p>
    <ul v-else class="ik-notification-list__rows">
      <li
        v-for="item in inbox.items.value"
        :key="item.id"
        class="ik-notification-list__row"
        :class="{ 'ik-notification-list__row--unread': !item.read_at }"
      >
        <button type="button" class="ik-notification-list__open" @click="emit('open', item)">
          <span class="ik-notification-list__line">
            <span class="ik-notification-list__name">{{ item.title }}</span>
            <time class="ik-notification-list__age" :datetime="item.created_at">{{ notificationAge(item.created_at, now) }}</time>
          </span>
          <span v-if="item.body" class="ik-notification-list__body">{{ item.body }}</span>
          <span v-if="workspaceName(item)" class="ik-notification-list__where">{{ workspaceName(item) }}</span>
        </button>
        <button
          type="button"
          class="ik-notification-list__mark"
          :aria-label="item.read_at ? labels.markUnread : labels.markRead"
          :title="item.read_at ? labels.markUnread : labels.markRead"
          @click="inbox.setRead(item, !item.read_at)"
        >
          <span class="ik-notification-list__dot" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <!-- An older page that failed: the rows shown stay, the notice and its retry follow them. -->
    <InlineNotice v-if="inbox.error.value === 'more'" tone="error">
      {{ labels.moreFailed }}
      <template #actions>
        <Button size="small" @click="inbox.loadMore()">{{ labels.retry }}</Button>
      </template>
    </InlineNotice>
    <div v-else-if="inbox.hasMore.value && inbox.items.value.length" class="ik-notification-list__more">
      <Button size="small" variant="soft" :loading="inbox.loading.value" @click="inbox.loadMore()">
        {{ labels.more }}
      </Button>
    </div>
  </div>
</template>

<script setup lang="ts">
// The rows behind the bell, newest first: an unread one bold with a dot
// at its end. Pressing a row opens it (the owner marks it read and goes to
// its link); the dot alone flips read and unread. "Mark all as read" takes
// what is loaded, so a notification arriving meanwhile stays unread.
import { computed } from 'vue'
import Button from '../components/Button.vue'
import InlineNotice from '../components/InlineNotice.vue'
import Loading from '../components/Loading.vue'
import { notificationAge, type InboxNotification, type NotificationInbox } from './inbox'

export interface NotificationListLabels {
  title: string
  markAllRead: string
  markRead: string
  markUnread: string
  empty: string
  loading: string
  more: string
  retry: string
  loadFailed: string
  moreFailed: string
}

const props = withDefaults(defineProps<{
  inbox: NotificationInbox
  /** A workspace's name by id, shown under a row of another workspace than the current one. */
  workspaces?: Record<string, string>
  currentWorkspace?: string | null
  labels?: Partial<NotificationListLabels>
  /** The clock rows are aged against (tests and previews pin it). */
  now?: Date
}>(), {
  workspaces: () => ({}),
  currentWorkspace: null,
  labels: () => ({}),
  now: undefined,
})

const emit = defineEmits<{ open: [item: InboxNotification] }>()

const labels = computed<NotificationListLabels>(() => ({
  title: 'Notifications',
  markAllRead: 'Mark all as read',
  markRead: 'Mark as read',
  markUnread: 'Mark as unread',
  empty: 'Nothing yet',
  loading: 'Loading the notifications',
  more: 'Show older',
  retry: 'Try again',
  loadFailed: 'The notifications could not be loaded',
  moreFailed: 'More notifications could not be loaded',
  ...props.labels,
}))

const now = computed(() => props.now ?? new Date())

function workspaceName(item: InboxNotification): string {
  if (!item.workspace_id || item.workspace_id === props.currentWorkspace) return ''
  return props.workspaces[item.workspace_id] ?? ''
}
</script>

<style scoped>
.ik-notification-list {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ik-notification-list__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 32px;
  padding: 0 4px 8px 8px;
}

.ik-notification-list__title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.ik-notification-list__empty {
  margin: 0;
  padding: 24px 8px;
  color: var(--color-text-muted);
  text-align: center;
}

.ik-notification-list__rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ik-notification-list__row {
  display: flex;
  align-items: flex-start;
  border-radius: 8px;
}

.ik-notification-list__row + .ik-notification-list__row {
  margin-top: 2px;
}

.ik-notification-list__row:hover {
  background: color-mix(in srgb, var(--color-text) 6%, transparent);
}

.ik-notification-list__open {
  appearance: none;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 8px 4px 8px 8px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.ik-notification-list__open:focus-visible,
.ik-notification-list__mark:focus-visible {
  outline: 2px solid var(--color-brand, var(--color-text-muted));
  outline-offset: -2px;
  border-radius: 8px;
}

.ik-notification-list__line {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.ik-notification-list__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 14px;
  line-height: 20px;
}

.ik-notification-list__row--unread .ik-notification-list__name {
  font-weight: 600;
}

.ik-notification-list__age,
.ik-notification-list__where {
  flex: none;
  color: var(--color-text-muted);
  font-size: 12px;
  line-height: 16px;
}

.ik-notification-list__body {
  color: var(--color-text-muted);
  font-size: 13px;
  line-height: 18px;
  overflow-wrap: anywhere;
}

.ik-notification-list__mark {
  appearance: none;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 36px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.ik-notification-list__dot {
  width: 8px;
  height: 8px;
  border: 1.5px solid var(--color-text-dim);
  border-radius: 50%;
  box-sizing: border-box;
  opacity: 0;
  transition: opacity 120ms;
}

.ik-notification-list__row:hover .ik-notification-list__dot,
.ik-notification-list__mark:focus-visible .ik-notification-list__dot {
  opacity: 1;
}

.ik-notification-list__row--unread .ik-notification-list__dot {
  border-color: var(--color-brand, var(--color-text));
  background: var(--color-brand, var(--color-text));
  opacity: 1;
}

.ik-notification-list__more {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}

@media (hover: none) {
  .ik-notification-list__dot {
    opacity: 1;
  }
}
</style>
