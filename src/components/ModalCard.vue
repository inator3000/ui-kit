<template>
  <n-modal
    v-bind="$attrs"
    :show="show"
    preset="card"
    :title="title"
    :closable="closable"
    :mask-closable="maskClosable"
    class="inator-modal-card"
    :class="`inator-modal-card--${size}`"
    @update:show="emit('update:show', $event)"
  >
    <slot />
  </n-modal>
</template>

<script setup lang="ts">
import { NModal } from 'naive-ui'

defineOptions({ inheritAttrs: false })

withDefaults(defineProps<{
  show: boolean
  title?: string
  size?: 'narrow' | 'compact' | 'medium' | 'default' | 'wide'
  closable?: boolean
  maskClosable?: boolean
}>(), {
  title: '',
  size: 'default',
  closable: true,
  maskClosable: true,
})

const emit = defineEmits<{
  'update:show': [value: boolean]
}>()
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

.inator-modal-card .n-card-header { padding: 18px 22px 8px; border-bottom: 0; }
.inator-modal-card .n-card-header__main { font-size: var(--inator-font-heading); font-weight: 800; }
.inator-modal-card .n-base-close { border: 1px solid var(--color-border); border-radius: 8px; background: rgba(255,255,255,.035); }
.inator-modal-card .n-card__content { max-height: min(76vh, 760px); overflow-y: auto; padding: 10px 22px 20px; }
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
.inator-modal-card div.n-base-selection-input,
.inator-modal-surface div.n-base-selection-input {
  align-self: stretch;
  display: flex;
  align-items: center;
}
.inator-modal-card .n-base-selection-input__content,
.inator-modal-surface .n-base-selection-input__content {
  display: flex;
  align-items: center;
  height: 100%;
  line-height: 1;
}
.inator-modal-card .inator-modal-select--optical-uppercase .n-base-selection-input__content,
.inator-modal-surface .inator-modal-select--optical-uppercase .n-base-selection-input__content {
  transform: translateY(var(--inator-modal-select-uppercase-offset-y, 2.4px));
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
  .inator-modal-card--narrow { width: calc(100vw - 24px); }
  .inator-modal-card .n-card-header { padding: 16px 16px 7px; }
  .inator-modal-card .n-card__content { max-height: 78vh; padding: 9px 16px 16px; }
  .inator-modal-surface { padding: 16px; }
}
</style>
