<template>
  <n-select
    v-bind="$attrs"
    v-model:value="value"
    class="inator-select-input"
    :theme-overrides="mergedThemeOverrides"
  >
    <template
      v-for="(_, slotName) in $slots"
      #[slotName]="slotProps"
    >
      <slot :name="slotName" v-bind="slotProps ?? {}" />
    </template>
  </n-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NSelect } from 'naive-ui'
import type { SelectProps } from 'naive-ui'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  themeOverrides?: SelectProps['themeOverrides']
}>()

const value = defineModel<SelectProps['value']>('value', { default: null })

const controlThemeOverrides: NonNullable<SelectProps['themeOverrides']> = {
  peers: {
    InternalSelection: {
      heightTiny: '28px',
      heightSmall: '32px',
      heightMedium: '36px',
      heightLarge: '40px',
      borderRadius: '9px',
      fontSizeTiny: 'var(--inator-font-body, 13px)',
      fontSizeSmall: 'var(--inator-font-body, 13px)',
      fontSizeMedium: 'var(--inator-font-control, 14px)',
      fontSizeLarge: 'var(--inator-font-control, 14px)',
      fontWeight: '500',
      textColor: 'var(--color-text-strong, #e2e3e5)',
      textColorDisabled: 'var(--color-text-disabled, #66666d)',
      placeholderColor: 'rgba(255, 255, 255, .5)',
      placeholderColorDisabled: 'var(--color-text-disabled, #66666d)',
      color: 'rgba(255, 255, 255, .05)',
      colorDisabled: 'rgba(255, 255, 255, .015)',
      colorActive: 'rgba(255, 255, 255, .05)',
      border: '1px solid rgba(255, 255, 255, .065)',
      borderHover: '1px solid rgba(255, 255, 255, .14)',
      borderActive: '1px solid color-mix(in srgb, var(--color-brand, #fbbf24) 52%, transparent)',
      borderFocus: '1px solid color-mix(in srgb, var(--color-brand, #fbbf24) 52%, transparent)',
      boxShadowHover: 'none',
      boxShadowActive: '0 0 0 2px color-mix(in srgb, var(--color-brand, #fbbf24) 12%, transparent)',
      boxShadowFocus: '0 0 0 2px color-mix(in srgb, var(--color-brand, #fbbf24) 12%, transparent)',
      caretColor: 'var(--color-brand, #fbbf24)',
      arrowColor: 'rgba(255, 255, 255, .5)',
      arrowColorDisabled: 'var(--color-text-disabled, #66666d)',
      loadingColor: 'var(--color-brand, #fbbf24)',
    },
  },
}

const mergedThemeOverrides = computed<NonNullable<SelectProps['themeOverrides']>>(() => {
  const overrides = props.themeOverrides ?? {}
  return {
    ...controlThemeOverrides,
    ...overrides,
    peers: {
      ...controlThemeOverrides.peers,
      ...overrides.peers,
      InternalSelection: {
        ...controlThemeOverrides.peers?.InternalSelection,
        ...overrides.peers?.InternalSelection,
      },
      InternalSelectMenu: {
        ...controlThemeOverrides.peers?.InternalSelectMenu,
        ...overrides.peers?.InternalSelectMenu,
      },
    },
  }
})
</script>

