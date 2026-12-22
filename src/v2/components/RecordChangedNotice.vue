<template>
  <InlineNotice v-if="change" class="ik-record-changed" tone="warning" reveal>
    <slot :change="change">
      {{ who }}<template v-if="change.changedAt">{{ ' ' }}<TimeAgo :value="change.changedAt" /></template>, after you opened it. Nothing is saved yet: what you typed is still here, and loading the newer version replaces it.
    </slot>
    <template #actions>
      <Button size="small" variant="soft" :loading="loading" @click="emit('reload')">{{ reloadLabel }}</Button>
    </template>
  </InlineNotice>
</template>

<script setup lang="ts">
// A save refused because someone else changed the record while the form was
// open (backend-kit's 409 `record_changed`, read by `recordChange`): who and
// when, that nothing was saved, and a button that loads the newer version.
// The form keeps what was typed until the user presses it; there is no
// merging and no saving over the other change. Drawn while `change` is set,
// above the form's actions; the application clears it when it has loaded the
// record again.
import type { RecordChange } from '../api/record-change'
import { computed } from 'vue'
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'
import TimeAgo from './TimeAgo.vue'

const props = withDefaults(defineProps<{
  /** `recordChange(error)` of the failed save; null draws nothing. */
  change: RecordChange | null
  /** The newer version is being loaded. */
  loading?: boolean
  reloadLabel?: string
}>(), {
  loading: false,
  reloadLabel: 'Load the newer version',
})
const emit = defineEmits<{
  /** Load the record again and put it in the form. */
  reload: []
}>()
defineSlots<{
  /** Other words, for the same change. */
  default?(props: { change: RecordChange }): unknown
}>()

const who = computed(() => {
  if (props.change?.changedByYou) return 'You changed this in another tab or on another device'
  return `Changed by ${props.change?.changedBy ?? 'someone else'}`
})
</script>
