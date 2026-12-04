<script setup lang="ts">
// A load that failed, with the one way out: "Try again". The message is the
// failure in words (`requestFailureMessage`); `retry` asks the page to run
// its load again, and `retrying` shows that it is running. An error
// `InlineNotice` with a small soft `Button` at its end; the root's
// `LoadFailure`, the same props, event and slot.
import Button from './Button.vue'
import InlineNotice from './InlineNotice.vue'

withDefaults(defineProps<{
  message: string
  retryLabel?: string
  retrying?: boolean
}>(), {
  retryLabel: 'Try again',
  retrying: false,
})

const emit = defineEmits<{
  retry: []
}>()

defineSlots<{
  /** Replaces `message` with richer content. */
  default?(): unknown
}>()
</script>

<template>
  <InlineNotice tone="error" class="ik-load-failure">
    <slot>{{ message }}</slot>
    <template #actions>
      <Button variant="soft" size="small" :loading="retrying" @click="emit('retry')">{{ retryLabel }}</Button>
    </template>
  </InlineNotice>
</template>
