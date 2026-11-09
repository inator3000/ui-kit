<template>
  <Card class="ik-credential-list" :aria-busy="loading || undefined">
    <CardHeader :title="title" :hint="count" :description="subtitle">
      <template v-if="actionVisible" #actions>
        <Button class="ik-credential-list__action" size="small" variant="primary" :disabled="loading" @click="emit('action')">
          {{ actionLabel }}
        </Button>
      </template>
    </CardHeader>
    <Loading v-if="loading" compact :label="loadingLabel" />
    <CardEmpty v-else-if="empty" :interactive="actionVisible" @click="emit('action')">{{ emptyLabel }}</CardEmpty>
    <CardRows v-else><slot /></CardRows>
  </Card>
</template>

<script setup lang="ts">
// The card a list of credentials (tokens, invites) sits in: a `CardHeader`
// with the title, the count as its hint, the subtitle under it and the one
// action (Create token, New invite) as a small primary `Button` at the
// right end, its right edge on the inset (a text button, not an icon one:
// it gives the header's overhang back); then `Loading` while the list
// loads, a `CardEmpty` row with nothing in it (the row adds the first when
// the action is allowed, else it only says so), or the rows.
import Button from '../components/Button.vue'
import Card from '../components/Card.vue'
import CardEmpty from '../components/CardEmpty.vue'
import CardHeader from '../components/CardHeader.vue'
import CardRows from '../components/CardRows.vue'
import Loading from '../components/Loading.vue'

withDefaults(defineProps<{
  title: string
  subtitle: string
  actionLabel: string
  emptyLabel: string
  loadingLabel: string
  /** Beside the title: "3 active", "2". */
  count?: string
  loading?: boolean
  empty?: boolean
  actionVisible?: boolean
}>(), {
  count: '',
  loading: false,
  empty: false,
  actionVisible: true,
})

const emit = defineEmits<{ action: [] }>()
</script>

<style>
.ik-credential-list__action {
  margin-right: var(--ik-card-action-overhang);
}

/* The rows' shared parts: a name with its chip, a monospace meta line. */
.ik-credential-row__main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}

.ik-credential-row__name {
  min-width: 0;
  overflow: hidden;
  color: var(--color-text-strong);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ik-credential-row__name--muted {
  color: var(--color-text-dim);
  font-weight: 500;
}

.ik-credential-row__meta,
.ik-credential-row__extra {
  margin-top: 4px;
  color: var(--color-text-muted);
  font-family: var(--ik-font-mono);
  font-size: 11.5px;
  line-height: 1.4;
}

.ik-credential-row__extra {
  font-family: inherit;
  font-size: 13px;
}
</style>
