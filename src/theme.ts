import type { GlobalThemeOverrides } from 'naive-ui'

export interface InatorThemeColors {
  primary: string
  primaryHover: string
  primaryPressed: string
  success?: string
  successHover?: string
  successPressed?: string
  warning?: string
  error?: string
}

export function createInatorTheme(colors: InatorThemeColors): GlobalThemeOverrides {
  return {
    common: {
      primaryColor: colors.primary,
      primaryColorHover: colors.primaryHover,
      primaryColorPressed: colors.primaryPressed,
      primaryColorSuppl: colors.primary,
      successColor: colors.success ?? colors.primary,
      successColorHover: colors.successHover ?? colors.success ?? colors.primaryHover,
      successColorPressed: colors.successPressed ?? colors.success ?? colors.primaryPressed,
      successColorSuppl: colors.success ?? colors.primary,
      ...(colors.warning ? { warningColor: colors.warning } : {}),
      ...(colors.error ? { errorColor: colors.error } : {}),
    },
    Select: {
      peers: {
        InternalSelectMenu: {
          height: 'min(calc(var(--n-option-height) * var(--inator-select-menu-rows, 7.6)), var(--inator-select-menu-max-height, 100vh))',
        },
      },
    },
  }
}
