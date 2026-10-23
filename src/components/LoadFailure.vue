<script setup lang="ts">
import InlineNotice from './InlineNotice.vue'
import SoftButton from './SoftButton.vue'

/**
 * A load that failed, with the one way out: «Try again». The message is the
 * failure in words (`requestFailureMessage`); `retry` asks the page to run
 * its load again, and `retrying` shows that it is running.
 */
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
  <InlineNotice tone="error" class="inator-load-failure">
    <slot>{{ message }}</slot>
    <template #action>
      <SoftButton size="small" :loading="retrying" @click="emit('retry')">{{ retryLabel }}</SoftButton>
    </template>
  </InlineNotice>
</template>
