<template>
  <n-modal
    v-bind="$attrs"
    :show="show"
    preset="card"
    :title="hasRichHeader ? undefined : title"
    :closable="!busy && closable"
    :mask-closable="!busy && maskClosable"
    :close-on-esc="!busy && closeOnEsc"
    :aria-busy="busy ? 'true' : undefined"
    class="inator-modal-card"
    :class="`inator-modal-card--${size}`"
    @update:show="onUpdateShow"
  >
    <template v-if="hasRichHeader" #header>
      <div class="inator-modal-card__heading">
        <div class="inator-modal-card__title" role="heading" aria-level="2">
          <slot name="title">{{ title }}</slot>
        </div>
        <div v-if="subtitle || $slots.subtitle" class="inator-modal-card__subtitle">
          <slot name="subtitle">{{ subtitle }}</slot>
        </div>
      </div>
    </template>
    <slot />
    <slot name="footer" />
  </n-modal>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'
import { NModal } from 'naive-ui'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  show: boolean
  title?: string
  subtitle?: string
  size?: 'narrow' | 'compact' | 'medium' | 'default' | 'wide'
  closable?: boolean
  maskClosable?: boolean
  closeOnEsc?: boolean
  busy?: boolean
}>(), {
  title: '',
  subtitle: '',
  size: 'default',
  closable: true,
  maskClosable: true,
  closeOnEsc: true,
  busy: false,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()

const slots = useSlots()
const hasRichHeader = computed(() => !!props.subtitle || !!slots.title || !!slots.subtitle)

function onUpdateShow(value: boolean) {
  if (props.busy && !value) return
  emit('update:show', value)
}
</script>

<style>
.inator-modal-card {
  --inator-select-menu-rows: 5.5;
  --inator-select-menu-max-height: 38vh;
  --inator-select-menu-max-height: 38dvh;
  --inator-modal-control-background: rgba(255,255,255,.05);
  --inator-modal-control-disabled-background: rgba(255,255,255,.015);
  --inator-modal-control-boundary: rgba(255,255,255,.065);
  --inator-modal-control-placeholder: rgba(255,255,255,.5);
  width: min(760px, calc(100vw - 28px));
  max-height: min(900px, calc(100vh - 28px));
  max-height: min(900px, calc(100dvh - 28px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--color-surface-1);
  color: var(--color-text-strong);
  box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.4);
}

.inator-modal-card--wide { width: min(980px, calc(100vw - 28px)); }
.inator-modal-card--medium { width: min(680px, calc(100vw - 28px)); }
.inator-modal-card--compact { width: min(560px, calc(100vw - 28px)); }
.inator-modal-card--narrow { width: min(480px, calc(100vw - 28px)); }

.inator-modal-card .n-card-header { flex: 0 0 auto; padding: 18px 22px 8px; border-bottom: 0; }
.inator-modal-card .n-card-header__main { font-size: var(--inator-font-heading); font-weight: 800; }
.inator-modal-card__heading { min-width: 0; }
.inator-modal-card__title {
  color: var(--color-text-strong);
  font-size: var(--inator-font-heading);
  font-weight: 800;
  letter-spacing: -.3px;
  line-height: 1.25;
}
.inator-modal-card__subtitle {
  margin-top: 5px;
  color: var(--color-text-muted);
  font-family: 'JetBrains Mono', ui-monospace, Menlo, monospace;
  font-size: var(--inator-font-label);
  font-weight: 500;
  line-height: 1.45;
}
.inator-modal-card .n-base-close { border: 1px solid var(--color-border); border-radius: 8px; background: rgba(255,255,255,.035); }
.inator-modal-card .n-card__content {
  min-height: 0;
  max-height: none;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px 22px 20px;
}
.inator-modal-card .n-input { border-radius: 9px; background: var(--inator-modal-control-background); }
.inator-modal-card .n-base-selection { border-radius: 9px; }
.inator-modal-card .n-base-selection-label,
.inator-modal-card .n-base-selection-tags { background-color: var(--inator-modal-control-background); }
.inator-modal-card .n-input:not(.n-input--disabled) { box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary); }
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}
.inator-modal-card .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-card .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-card .n-input.n-input--disabled,
.inator-modal-card .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-modal-card .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-modal-control-disabled-background);
}
.inator-modal-card .inator-modal-control-surface {
  background: var(--inator-modal-control-background);
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}

.inator-modal-surface {
  --inator-select-menu-rows: 5.5;
  --inator-select-menu-max-height: 38vh;
  --inator-select-menu-max-height: 38dvh;
  --inator-modal-control-background: rgba(255,255,255,.05);
  --inator-modal-control-disabled-background: rgba(255,255,255,.015);
  --inator-modal-control-boundary: rgba(255,255,255,.065);
  --inator-modal-control-placeholder: rgba(255,255,255,.5);
  width: min(var(--inator-modal-width, 560px), calc(100vw - 24px));
  max-height: min(900px, calc(100vh - 24px));
  overflow-y: auto;
  padding: 18px 22px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--inator-page-card-radius);
  background: var(--color-surface-1);
  color: var(--color-text-strong);
  box-shadow: 0 30px 80px rgba(0,0,0,.55), 0 8px 24px rgba(0,0,0,.4);
}

.inator-modal-surface .n-input { border-radius: 9px; background: var(--inator-modal-control-background); }
.inator-modal-surface .n-base-selection { border-radius: 9px; }
.inator-modal-surface .n-base-selection-label,
.inator-modal-surface .n-base-selection-tags { background-color: var(--inator-modal-control-background); }
.inator-modal-surface .n-input:not(.n-input--disabled) { box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary); }
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-label,
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-tags {
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}
.inator-modal-surface .n-input:not(.n-input--disabled) .n-input__placeholder,
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-selection-placeholder {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-surface .n-base-selection:not(.n-base-selection--disabled) .n-base-suffix__arrow {
  color: var(--inator-modal-control-placeholder);
}
.inator-modal-surface .n-input.n-input--disabled,
.inator-modal-surface .n-base-selection.n-base-selection--disabled .n-base-selection-label,
.inator-modal-surface .n-base-selection.n-base-selection--disabled .n-base-selection-tags {
  background-color: var(--inator-modal-control-disabled-background);
}
.inator-modal-surface .inator-modal-control-surface {
  background: var(--inator-modal-control-background);
  box-shadow: inset 0 0 0 1px var(--inator-modal-control-boundary);
}

@media (max-width: 640px) {
  .inator-modal-card,
  .inator-modal-card--wide,
  .inator-modal-card--medium,
  .inator-modal-card--compact,
  .inator-modal-card--narrow {
    width: calc(100vw - 24px);
    max-height: calc(100vh - 24px);
    max-height: calc(100dvh - 24px);
  }
  .inator-modal-card .n-card-header { padding: 16px 16px 7px; }
  .inator-modal-card .n-card__content { padding: 9px 16px 16px; }
  .inator-modal-surface { padding: 16px; }
}
</style>
