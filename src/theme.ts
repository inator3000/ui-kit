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

/**
 * The CSS custom properties the kit's stylesheet and an application's
 * Tailwind utilities read for the brand colour, from a theme made by
 * `createInatorTheme`: `--color-brand`, `--color-brand-hover`,
 * `--color-brand-pressed`. AppScaffold sets them on the document element from
 * its `themeOverrides`, so the theme is where the colour is written down.
 * Empty for a theme without a primary colour.
 */
export function inatorBrandCssVars(theme: GlobalThemeOverrides | undefined): Record<string, string> {
  const common = theme?.common ?? {}
  const vars: Record<string, string> = {}
  if (common.primaryColor) vars['--color-brand'] = common.primaryColor
  if (common.primaryColorHover) vars['--color-brand-hover'] = common.primaryColorHover
  if (common.primaryColorPressed) vars['--color-brand-pressed'] = common.primaryColorPressed
  return vars
}
