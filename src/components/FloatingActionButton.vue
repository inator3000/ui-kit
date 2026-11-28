<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import ActionButton from './ActionButton.vue'

const props = withDefaults(defineProps<{
  label: string
  ariaLabel?: string
  hidden?: boolean
  disabled?: boolean
  compact?: boolean
  collapseAfter?: number
}>(), {
  ariaLabel: '',
  hidden: false,
  disabled: false,
  compact: false,
  collapseAfter: 96,
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

const scrollCompact = ref(false)
const compact = computed(() => props.compact || scrollCompact.value)
let scrollTarget: HTMLElement | Window | null = null

function updateCompact() {
  const scrollTop = scrollTarget instanceof HTMLElement ? scrollTarget.scrollTop : window.scrollY
  scrollCompact.value = scrollTop > props.collapseAfter
}

function connectScrollTarget() {
  scrollTarget?.removeEventListener('scroll', updateCompact)
  scrollTarget = document.querySelector<HTMLElement>('.ak-app-mobile-content-scroll') ?? window
  scrollTarget.addEventListener('scroll', updateCompact, { passive: true })
  updateCompact()
}

function handleResize() {
  void nextTick(connectScrollTarget)
}

onMounted(() => {
  window.addEventListener('resize', handleResize, { passive: true })
  void nextTick(connectScrollTarget)
})
onBeforeUnmount(() => {
  scrollTarget?.removeEventListener('scroll', updateCompact)
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <Teleport to="body">
    <ActionButton
      v-show="!hidden"
      class="ak-floating-action"
      :class="{ 'ak-floating-action--compact': compact }"
      :disabled="disabled"
      :aria-label="ariaLabel || label"
      :title="compact ? label : undefined"
      @click="emit('click', $event)"
    >
      <template #icon><slot name="icon" /></template>
      {{ label }}
    </ActionButton>
  </Teleport>
</template>

<style scoped>
:global(.ak-action-button.ak-floating-action) { display: none; }
@media (max-width: 767px) {
  :global(.ak-action-button.ak-floating-action) {
    position: fixed;
    right: calc(var(--inator-page-gutter, 12px) + env(safe-area-inset-right));
    /* Over the v2 AppScaffold's phone tab bar when there is one (as the v2
       PageAction; AppTabBar sets the height), over the safe area otherwise. */
    bottom: calc(14px + var(--ik-app-tabs-height, env(safe-area-inset-bottom)));
    z-index: 20;
    display: inline-flex;
    box-sizing: border-box;
    min-width: 42px;
    min-height: 42px;
    gap: 8px;
    padding: 10px 13px;
    border-radius: 12px;
    box-shadow: 0 8px 28px rgba(0, 0, 0, .38);
    /* The ActionButton's tint is over the surface it sits on; floating, it
       sits on whatever scrolls under it, so it brings the raised level. */
    background: color-mix(in srgb, var(--color-brand, var(--inator-color-text-muted)) 12%, var(--color-surface-raised));
    transition: gap .18s ease, padding .18s ease, background-color .15s, border-color .15s, color .15s, opacity .15s;
  }
  :global(.ak-action-button.ak-floating-action:is(:disabled, [aria-disabled="true"])) {
    background: color-mix(in srgb, var(--color-text-disabled, #66666d) 10%, var(--color-surface-raised));
  }
  :global(.ak-floating-action .ak-action-button__label) {
    max-width: min(
      180px,
      calc(
        100vw
        - 84px
        - env(safe-area-inset-left)
        - env(safe-area-inset-right)
      )
    );
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 1;
    transition: max-width .18s ease, opacity .14s ease;
  }
  :global(.ak-action-button.ak-floating-action.ak-floating-action--compact) {
    width: 42px;
    min-width: 42px;
    max-width: 42px;
    height: 42px;
    min-height: 42px;
    max-height: 42px;
    gap: 0;
    padding: 0;
  }
  :global(.ak-floating-action--compact .ak-action-button__label) {
    flex: 0 0 0;
    width: 0;
    max-width: 0;
    opacity: 0;
  }
}
</style>
