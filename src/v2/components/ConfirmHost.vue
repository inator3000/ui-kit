<template>
  <ConfirmDialog
    v-for="item in shown"
    :key="item.question.id"
    :show="item.open"
    :title="item.question.title"
    :content="item.question.content"
    :confirm-label="item.question.confirmLabel"
    :cancel-label="item.question.cancelLabel"
    :tone="item.question.tone"
    :mobile-sheet="item.question.mobileSheet"
    @confirm="settle(item, true)"
    @cancel="settle(item, false)"
  >
    <component :is="item.question.body" v-if="item.question.body" />
  </ConfirmDialog>
</template>

<script setup lang="ts">
// Where the questions of `useConfirmAction()` and `useDiscardGuard()` are
// shown: each one a `ConfirmDialog`, one at a time, oldest first, the next
// opening as the last one leaves. `AppScaffold` renders one on both its
// branches; an application on no scaffold mounts one at its root. Like the
// `Toaster`, two on a page show each question once: the first set up does,
// the next takes over when it goes. Each question gets a dialog of its own
// (keyed by it), kept until its leave transition is over.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { DIALOG_TRANSITION_MS } from '../composables/useDialog'
import { answerConfirm, confirmQuestions, isConfirmHostDrawing, registerConfirmHost, type ConfirmQuestion } from '../confirm'
import ConfirmDialog from './ConfirmDialog.vue'

type Shown = { question: ConfirmQuestion; open: boolean }

const { host, release } = registerConfirmHost()
const draws = computed(() => isConfirmHostDrawing(host))
const shown = ref<Shown[]>([])
const leaving = new Set<ReturnType<typeof setTimeout>>()

watch(() => (draws.value ? confirmQuestions[0] : undefined), (head) => {
  if (head && !shown.value.some(item => item.question.id === head.id)) shown.value.push({ question: head as ConfirmQuestion, open: true })
}, { immediate: true })

function settle(item: Shown, confirmed: boolean) {
  if (!item.open) return
  item.open = false
  answerConfirm(item.question.id, confirmed)
  const timer = setTimeout(() => {
    leaving.delete(timer)
    shown.value = shown.value.filter(other => other !== item)
  }, DIALOG_TRANSITION_MS + 50)
  leaving.add(timer)
}

onBeforeUnmount(() => {
  for (const timer of leaving) clearTimeout(timer)
  release()
})
</script>
