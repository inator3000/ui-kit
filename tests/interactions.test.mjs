import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

test('ActionMenu owns the generic dropdown contract and default trigger', async () => {
  const [component, types, legacy] = await Promise.all([
    readFile(new URL('../src/components/ActionMenu.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/actionMenu.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/MobileActionMenu.vue', import.meta.url), 'utf8'),
  ])

  assert.match(types, /export type ActionMenuOption/)
  assert.match(types, /export type ActionMenuTrigger/)
  assert.match(component, /<n-dropdown/)
  assert.match(component, /:placement="placement"/)
  assert.match(component, /:trigger="trigger"/)
  assert.match(component, /defineModel<boolean>\('show'/)
  assert.match(component, /v-model:show="show"/)
  assert.match(component, /<slot name="trigger"/)
  assert.match(component, /EllipsisVerticalOutline/)
  assert.match(component, /emit\('select', key/)

  assert.match(legacy, /@deprecated Use ActionMenu/)
  assert.match(legacy, /import ActionMenu from '\.\/ActionMenu\.vue'/)
  assert.match(legacy, /defineModel<boolean>\('show'/)
  assert.match(legacy, /v-model:show="show"/)
  assert.doesNotMatch(legacy, /NDropdown/)
})

test('BatchRunner uses the shared responsive batch-action design contract', async () => {
  const source = await readFile(
    new URL('../src/components/BatchRunner.vue', import.meta.url),
    'utf8',
  )

  assert.match(source, /class="inator-batch-runner"/)
  assert.match(source, /class="inator-batch-runner__toolbar"/)
  assert.match(source, /class="inator-batch-runner__action-select"/)
  assert.match(source, /import SelectInput from '\.\/SelectInput\.vue'/)
  assert.match(source, /<SelectInput/)
  assert.match(source, /const actionSelectMenuThemeOverrides: NonNullable<SelectProps\['themeOverrides'\]>/)
  assert.match(source, /optionColorActive: 'color-mix/)
  assert.match(source, /class: 'inator-batch-runner__action-menu'/)
  assert.match(source, /:menu-props="actionSelectMenuProps"/)
  assert.match(source, /:theme-overrides="actionSelectMenuThemeOverrides"/)
  assert.match(source, /menu-size="small"/)
  assert.match(source, /\.inator-batch-runner__action-menu \.n-base-select-group-header/)
  assert.match(source, /<ToneChip :tone="selected\.length \? 'info' : 'neutral'">/)
  assert.match(source, /selectionTotal\?: number \| null/)
  assert.match(source, /const selectionLabel = computed/)
  assert.match(source, /props\.selectionTotal === null/)
  assert.match(source, /\$\{selected\} selected/)
  assert.match(source, /\$\{selected\}\/\$\{countFormatter\.format\(props\.selectionTotal\)\} selected/)
  assert.match(source, /\{\{ selectionLabel \}\}/)
  assert.match(source, /<slot name="selection-actions" \/>/)
  assert.doesNotMatch(source, /Select all/)
  assert.match(source, /resolveByLogin\?: \(logins: string\[\]\)/)
  assert.match(source, /source: 'paste' \| 'results'/)
  assert.match(source, /if \(resolvingByLogin\.value\) return/)
  assert.match(source, /:busy="resolvingByLogin"/)
  assert.match(source, /<ActionButton[\s\S]*v-if="!running"[\s\S]*Run action/)
  assert.match(source, /<SoftButton[\s\S]*v-else[\s\S]*tone="danger"[\s\S]*Cancel/)
  assert.match(source, /ClipboardOutline/)
  assert.match(source, /<n-tooltip v-if="showSelectByLogin" trigger="hover">/)
  assert.match(source, /<SoftButton[\s\S]*icon-only[\s\S]*aria-label="Paste logins"/)
  assert.match(source, /<template #trigger>/)
  assert.match(source, /OptionsOutline/)
  assert.match(source, /<ModalCard[\s\S]*title="Select by login"/)
  assert.match(source, /showLogAction: false/)
  assert.match(source, /v-if="showLogAction"/)
  assert.match(source, /@media \(max-width: 767px\)/)
  assert.match(source, /grid-template-columns: minmax\(0, 1fr\) auto/)
  assert.doesNotMatch(source, /<n-modal|<n-button|<n-tag|📋|⚙|✓|✗/)
  assert.doesNotMatch(source, /style="/)
})

test('SelectInput owns the canonical quiet select-control surface', async () => {
  const [component, componentExports, rootExports] = await Promise.all([
    readFile(new URL('../src/components/SelectInput.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/index.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.ts', import.meta.url), 'utf8'),
  ])

  assert.match(component, /<n-select/)
  assert.match(component, /class="inator-select-input"/)
  assert.match(component, /v-bind="\$attrs"/)
  assert.match(component, /v-model:value="value"/)
  assert.match(component, /heightSmall: '32px'/)
  assert.match(component, /fontWeight: '500'/)
  assert.match(component, /color: 'rgba\(255, 255, 255, \.05\)'/)
  assert.match(component, /colorActive: 'rgba\(255, 255, 255, \.05\)'/)
  assert.match(component, /border: '1px solid rgba\(255, 255, 255, \.065\)'/)
  assert.match(component, /placeholderColor: 'rgba\(255, 255, 255, \.5\)'/)
  assert.match(component, /InternalSelectMenu:/)
  assert.match(componentExports, /export \{ default as SelectInput \} from '\.\/SelectInput\.vue'/)
  assert.match(rootExports, /SearchInput, SelectInput,/)
  assert.doesNotMatch(component, /rgba\(255, 255, 255, \.1\)/)
})

test('FormField uses a fieldset and legend for grouped controls', async () => {
  const source = await readFile(new URL('../src/components/FormField.vue', import.meta.url), 'utf8')

  assert.match(source, /group\?: boolean/)
  assert.match(source, /<fieldset v-if="group"/)
  assert.match(source, /<legend class="inator-form-field__label">/)
  assert.match(source, /<label v-else/)
  assert.match(source, /\.inator-form-field--group \{[^}]*border: 0;/s)
})

test('ResponsiveDrawer owns adaptive placement, slots, safe areas and swipe close', async () => {
  const source = await readFile(new URL('../src/components/ResponsiveDrawer.vue', import.meta.url), 'utf8')

  assert.match(source, /defineModel<boolean>/)
  assert.match(source, /import \{ INATOR_MOBILE_BREAKPOINT \} from '\.\.\/constants'/)
  assert.match(source, /useMediaQuery\(`\(max-width: \$\{INATOR_MOBILE_BREAKPOINT\}px\)`\)/)
  assert.match(source, /\? \(isMobile\.value \? 'bottom' : 'right'\)/)
  assert.match(source, /<n-drawer/)
  assert.match(source, /<n-drawer-content/)
  assert.match(source, /<slot name="header"/)
  assert.match(source, /<slot name="subtitle"/)
  assert.match(source, /<slot name="footer"/)
  assert.match(source, /SWIPE_CLOSE_THRESHOLD_PX = 72/)
  assert.match(source, /@pointerdown="onPointerDown"/)
  assert.match(source, /@touchstart\.passive="onTouchStart"/)
  assert.match(source, /env\(safe-area-inset-bottom/)
  assert.match(source, /ResponsiveDrawerHeightPreset = 'content' \| 'viewport'/)
  assert.match(source, /heightPreset: 'content'/)
  assert.match(source, /if \(props\.height !== undefined\) return props\.height/)
  assert.match(source, /props\.heightPreset === 'viewport' \? 'min\(82dvh, 760px\)' : 'auto'/)
  assert.match(source, /:height="resolvedHeight"/)
})

test('useConfirmAction resolves every confirmation path exactly once', async () => {
  const source = await readFile(new URL('../src/composables/useConfirmAction.ts', import.meta.url), 'utf8')

  assert.match(source, /export type ConfirmActionOptions/)
  assert.match(source, /export type ConfirmAction = .*Promise<boolean>/)
  assert.match(source, /let settled = false/)
  assert.match(source, /if \(settled\) return/)
  assert.match(source, /onPositiveClick: \(\) => settle\(true\)/)
  assert.match(source, /onNegativeClick: \(\) => settle\(false\)/)
  assert.match(source, /onClose: \(\) => settle\(false\)/)
  assert.match(source, /onMaskClick: \(\) => settle\(false\)/)
  assert.match(source, /tone === 'danger' \? dialog\.error : dialog\.warning/)
  assert.match(source, /tone === 'danger' \? 'error' : 'warning'/)
})

test('TokenRevealModal builds a same-origin API-token quick start with an override', async () => {
  const source = await readFile(
    new URL('../src/components/tokens/TokenRevealModal.vue', import.meta.url),
    'utf8',
  )

  assert.match(source, /baseUrl\?: string/)
  assert.match(source, /props\.baseUrl\?\.trim\(\)/)
  assert.match(source, /override\.replace\(\/\\\/\+\$\/, ''\)/)
  assert.match(source, /typeof window !== 'undefined'/)
  assert.match(source, /window\.location\.origin/)
  assert.match(source, /X-API-Token: \$\{props\.token\}/)
  assert.doesNotMatch(source, /Authorization: Bearer/)
  assert.doesNotMatch(source, /https:\/\/your\.host/)
})
