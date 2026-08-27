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

test('BatchRunner keeps generic execution separate from its account adapter', async () => {
  const [adapter, core, contracts] = await Promise.all([
    readFile(new URL('../src/components/BatchRunner.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/BatchRunnerCore.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/batchRunnerContracts.ts', import.meta.url), 'utf8'),
  ])

  assert.match(adapter, /<BatchRunnerCore/)
  assert.match(core, /class="inator-batch-runner"/)
  assert.match(core, /class="inator-batch-runner__toolbar"/)
  assert.match(core, /class="inator-batch-runner__action-select inator-filter-field"/)
  assert.match(core, /NSelect/)
  assert.match(core, /<n-select/)
  assert.match(core, /--inator-filter-control-boundary: transparent/)
  assert.doesNotMatch(core, /n-base-selection__(?:state-)?border/)
  assert.doesNotMatch(core, /SelectInput|actionSelectMenuThemeOverrides|actionSelectMenuProps/)
  const actionSelect = core.match(/<n-select[\s\S]*?\/>/)?.[0]
  assert.ok(actionSelect)
  assert.doesNotMatch(actionSelect, /:bordered=/)
  assert.doesNotMatch(
    actionSelect,
    /:menu-props=|:theme-overrides=|menu-size=|size="small"|max-tag-count/,
  )
  assert.match(core, /<ToneChip :tone="selectedCount \? 'info' : 'neutral'">/)
  assert.match(core, /selectedCount: number/)
  assert.match(core, /const selectionLabel = computed/)
  assert.match(core, /<slot[\s\S]*name="selection-actions"/)
  assert.match(core, /name="selection-extra"/)
  assert.match(core, /name="result-actions"/)
  assert.match(core, /<ActionButton[\s\S]*v-if="!running"[\s\S]*Run action/)
  assert.match(core, /<SoftButton[\s\S]*v-else[\s\S]*tone="danger"[\s\S]*Cancel/)
  assert.match(core, /OptionsOutline/)
  assert.match(core, /@media \(max-width: 767px\)/)
  assert.match(core, /grid-template-columns: minmax\(0, 1fr\) auto/)

  assert.match(adapter, /resolveByLogin\?: \(logins: string\[\]\)/)
  assert.match(adapter, /source: 'paste' \| 'results'/)
  assert.match(adapter, /ClipboardOutline/)
  assert.match(adapter, /aria-label="Paste logins"/)
  assert.match(adapter, /<ModalCard[\s\S]*title="Select by login"/)
  assert.doesNotMatch(core, /login|account_id|Account logins|Paste logins/)
  assert.match(contracts, /BatchRunnerProgress/)
  assert.ok(adapter.split('\n').length <= 290)
  assert.ok(core.split('\n').length <= 350)
  assert.doesNotMatch(`${adapter}\n${core}`, /<n-modal|<n-button|<n-tag|📋|⚙|✓|✗/)
  assert.doesNotMatch(`${adapter}\n${core}`, /style="/)
})

test('the kit reuses Naive UI select instead of owning a competing select surface', async () => {
  const [batchRunner, componentExports, rootExports] = await Promise.all([
    readFile(new URL('../src/components/BatchRunnerCore.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/index.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.ts', import.meta.url), 'utf8'),
  ])

  assert.match(batchRunner, /\bNSelect\b/)
  assert.match(batchRunner, /<n-select/)
  assert.match(batchRunner, /class="inator-batch-runner__action-select inator-filter-field"/)
  assert.doesNotMatch(batchRunner, /SelectInput/)
  assert.doesNotMatch(componentExports, /SelectInput/)
  assert.doesNotMatch(rootExports, /SelectInput/)
})

test('FormField owns grouped semantics and an opt-in page control surface', async () => {
  const source = await readFile(new URL('../src/components/FormField.vue', import.meta.url), 'utf8')

  assert.match(source, /group\?: boolean/)
  assert.match(source, /surface\?: boolean/)
  assert.match(source, /<fieldset\s+v-if="group"/)
  assert.match(source, /<legend class="inator-form-field__label">/)
  assert.match(source, /<label\s+v-else/)
  assert.match(source, /\.inator-form-field--group \{[^}]*border: 0;/s)
  assert.match(source, /'inator-form-field--surface': surface/)
  assert.match(source, /\.inator-form-field--surface :deep\(\.n-input\)/)
  assert.match(source, /--inator-form-control-boundary/)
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
  assert.match(source, /ResponsiveDrawerBodyMode = 'scroll' \| 'fill'/)
  assert.match(source, /ResponsiveDrawerClosePlacement = 'header' \| 'overlay'/)
  assert.match(source, /heightPreset: 'content'/)
  assert.match(source, /headerless: false/)
  assert.match(source, /fullViewport: false/)
  assert.match(source, /bodyMode: 'scroll'/)
  assert.match(source, /closePlacement: 'header'/)
  assert.match(source, /if \(props\.height !== undefined\) return props\.height/)
  assert.match(source, /if \(props\.fullViewport\) return '100dvh'/)
  assert.match(source, /props\.heightPreset === 'viewport' \? 'min\(82dvh, 760px\)' : 'auto'/)
  assert.match(source, /:height="resolvedHeight"/)
  assert.match(source, /inator-responsive-drawer--headerless/)
  assert.match(source, /inator-responsive-drawer--full-viewport/)
  assert.match(source, /inator-responsive-drawer--body-fill/)
  assert.match(source, /inator-responsive-drawer--close-overlay/)
  assert.match(source, /env\(safe-area-inset-top/)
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
