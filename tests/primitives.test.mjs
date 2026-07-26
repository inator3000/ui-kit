import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const component = name => readFile(
  new URL(`../src/components/${name}.vue`, import.meta.url),
  'utf8',
)

test('metric primitives own responsive layout, tones and generic slots', async () => {
  const [eyebrow, grid, card] = await Promise.all([
    component('Eyebrow'),
    component('MetricGrid'),
    component('MetricCard'),
  ])

  assert.match(eyebrow, /'brand' \| 'muted' \| 'dim'/)
  assert.match(eyebrow, /font-family: 'JetBrains Mono'/)
  assert.match(grid, /columns\?: 1 \| 2 \| 3 \| 4/)
  assert.match(grid, /mobileColumns\?: 1 \| 2/)
  assert.match(grid, /@media \(max-width: 767px\)/)
  assert.match(card, /'neutral' \| 'brand' \| 'positive' \| 'negative' \| 'info'/)
  assert.match(card, /<slot name="label">/)
  assert.match(card, /<slot name="value"/)
  assert.match(card, /<slot name="meta"/)
  assert.match(card, /<slot name="trend"/)
  assert.match(card, /inator-metric-card__content \{ color: var\(--inator-metric-card-active-color\)/)
  assert.match(card, /inator-metric-card--interactive:focus-visible/)
})

test('empty state and tone chip expose shared interaction and semantic tone contracts', async () => {
  const [empty, chip] = await Promise.all([
    component('EmptyState'),
    component('ToneChip'),
  ])

  assert.match(empty, /size\?: 'compact' \| 'default'/)
  assert.match(empty, /:type="as === 'button' \? 'button' : undefined"/)
  assert.match(empty, /:aria-label="as === 'button'/)
  assert.match(empty, /<slot name="icon"/)
  assert.match(empty, /<slot name="actions"/)
  assert.match(empty, /inator-empty-state--interactive:focus-visible/)
  assert.match(chip, /'neutral' \| 'brand' \| 'info' \| 'success' \| 'warning' \| 'danger'/)
  assert.match(chip, /--inator-tone-chip-color/)
  assert.match(chip, /<slot name="leading">/)
  assert.match(chip, /inator-tone-chip__dot/)
  assert.match(chip, /:type="as === 'button' \? 'button' : undefined"/)
  assert.match(chip, /'inator-tone-chip--interactive': as === 'button' \|\| as === 'a'/)
  assert.match(chip, /\.inator-tone-chip--interactive:focus-visible/)
})

test('entity avatar derives initials and falls back when an image fails', async () => {
  const avatar = await component('EntityAvatar')

  assert.match(avatar, /<span[\s\S]*class="inator-entity-avatar"/)
  assert.match(avatar, /size\?: number \| 'sm' \| 'md' \| 'lg'/)
  assert.match(avatar, /shape\?: 'circle' \| 'rounded'/)
  assert.match(avatar, /tone\?: 'neutral' \| 'brand'/)
  assert.match(avatar, /initials\?: string/)
  assert.match(avatar, /@error="imageFailed = true"/)
  assert.match(avatar, /watch\(\(\) => props\.src/)
  assert.match(avatar, /Array\.from/)
  assert.match(avatar, /role="img"/)
})

test('account settings delegates avatar fallback and image handling to EntityAvatar', async () => {
  const source = await readFile(
    new URL('../src/components/settings/AccountSettingsCard.vue', import.meta.url),
    'utf8',
  )

  assert.match(source, /import EntityAvatar from '\.\.\/EntityAvatar\.vue'/)
  assert.match(source, /<EntityAvatar/)
  assert.match(source, /:initials="initials"/)
  assert.match(source, /:src="avatarSrc"/)
  assert.match(source, /\.ak-account-settings__avatar \{[^}]*width: 44px;[^}]*height: 44px;[^}]*overflow: hidden;/s)
  assert.match(source, /\.ak-account-settings__avatar :deep\(img\) \{[^}]*object-fit: cover;/s)
  assert.doesNotMatch(source, /fallbackInitials/)
})

test('sparkline filters invalid values and handles empty, single and equal series', async () => {
  const sparkline = await component('Sparkline')

  assert.match(sparkline, /filter\(value => Number\.isFinite\(value\)\)/)
  assert.match(sparkline, /if \(values\.length === 0\) return \[\]/)
  assert.match(sparkline, /if \(values\.length === 1\)/)
  assert.match(sparkline, /range === 0/)
  assert.match(sparkline, /preserveAspectRatio="none"/)
  assert.match(sparkline, /width: 100%/)
  assert.match(sparkline, /:aria-label="ariaLabel \|\| undefined"/)
  assert.match(sparkline, /vector-effect="non-scaling-stroke"/)
})

test('date and ranked row primitives own responsive and progress semantics', async () => {
  const [header, row] = await Promise.all([
    component('DateGroupHeader'),
    component('RankedBarRow'),
  ])

  assert.match(header, /count\?: number/)
  assert.match(header, /inator-date-group-header--sticky/)
  assert.match(header, /<slot name="title">/)
  assert.match(header, /<slot name="meta">/)
  assert.match(header, /<slot name="actions"/)
  assert.match(header, /@media \(max-width: 767px\)/)
  assert.match(row, /role="progressbar"/)
  assert.match(row, /aria-valuemin="0"/)
  assert.match(row, /:aria-valuemax="safeMax"/)
  assert.match(row, /Math\.min\(safeMax\.value, safeValue\.value\)/)
  assert.match(row, /<slot name="leading"/)
  assert.match(row, /<slot name="label">/)
  assert.match(row, /<slot name="value">/)
  assert.match(row, /@media \(max-width: 767px\)/)
})

test('interactive rows own semantic activation, action reveal and mobile fallbacks', async () => {
  const row = await component('InteractiveRow')

  assert.match(row, /<button[\s\S]*class="inator-interactive-row__main"/)
  assert.match(row, /<slot name="leading"/)
  assert.match(row, /<slot name="trailing"/)
  assert.match(row, /<slot name="actions"/)
  assert.match(row, /actionMode\?: 'append' \| 'replace-trailing'/)
  assert.match(row, /actionsOnMobile\?: boolean/)
  assert.match(row, /@click="emit\('activate', \$event\)"/)
  assert.match(row, /v-if="slots\.actions && !disabled"/)
  assert.match(row, /'inator-interactive-row--has-leading': Boolean\(slots\.leading\)/)
  assert.match(row, /'inator-interactive-row--has-trailing': Boolean\(slots\.trailing\)/)
  assert.match(row, /v-if="slots\.leading" class="inator-interactive-row__leading"/)
  assert.match(row, /v-if="slots\.trailing" class="inator-interactive-row__trailing"/)
  assert.match(row, /--inator-interactive-row-inline-padding: 12px/)
  assert.match(row, /\.inator-interactive-row--has-leading \.inator-interactive-row__main/)
  assert.match(row, /\.inator-interactive-row--has-trailing \.inator-interactive-row__main/)
  assert.doesNotMatch(row, /inator-interactive-row--trailing-only/)
  assert.match(row, /\.inator-interactive-row--hoverable:hover::before/)
  assert.match(row, /:focus-within \.inator-interactive-row__actions/)
  assert.match(row, /@media \(max-width: 767px\)/)
})

test('filter date range enforces ordered endpoints inside the shared filter surface', async () => {
  const range = await component('FilterDateRange')

  assert.match(range, /defineModel<number \| null>\('start'/)
  assert.match(range, /defineModel<number \| null>\('end'/)
  assert.match(range, /<FilterField[\s\S]*:columns="2"/)
  assert.match(range, /timestamp > end\.value/)
  assert.match(range, /timestamp < start\.value/)
  assert.match(range, /placement="bottom-start"/)
  assert.match(range, /placement="bottom-end"/)
})

test('responsive page action, loading state and toggle field keep narrow contracts', async () => {
  const [action, floatingAction, loading, toggle] = await Promise.all([
    component('ResponsivePageAction'),
    component('FloatingActionButton'),
    component('LoadingState'),
    component('ToggleField'),
  ])

  assert.match(action, /<ActionButton/)
  assert.match(action, /<FloatingActionButton/)
  assert.match(action, /floatingHidden\?: boolean/)
  assert.match(action, /floatingCompact\?: boolean/)
  assert.match(action, /:compact="floatingCompact"/)
  assert.match(action, /@media \(max-width: 767px\)/)
  assert.match(floatingAction, /compact\?: boolean/)
  assert.match(floatingAction, /props\.compact \|\| scrollCompact\.value/)
  assert.match(floatingAction, /max-width: min\(\s*180px,/)
  assert.match(floatingAction, /env\(safe-area-inset-left\)/)
  assert.match(floatingAction, /env\(safe-area-inset-right\)/)
  assert.match(floatingAction, /text-overflow: ellipsis/)
  assert.doesNotMatch(floatingAction, /max-width: 110px/)
  assert.match(loading, /role="status"/)
  assert.match(loading, /<n-spin/)
  assert.match(loading, /size\?: 'compact' \| 'default'/)
  assert.match(toggle, /defineModel<boolean>/)
  assert.match(toggle, /role="group"/)
  assert.match(toggle, /:aria-labelledby="labelId"/)
  assert.match(toggle, /<n-switch/)
})

test('inline notices and form stacks own repeated feedback and field geometry', async () => {
  const [notice, stack] = await Promise.all([
    component('InlineNotice'),
    component('FormStack'),
  ])

  assert.match(notice, /tone\?: 'info' \| 'warning' \| 'error'/)
  assert.match(notice, /role\?: 'status' \| 'alert'/)
  assert.match(notice, /props\.role \?\? \(props\.tone === 'error' \? 'alert' : 'status'\)/)
  assert.match(notice, /aria-atomic="true"/)
  assert.match(notice, /v-if="\$slots\.action"/)
  assert.match(notice, /<slot name="action"/)
  assert.match(notice, /inator-inline-notice--info/)
  assert.match(notice, /inator-inline-notice--error/)
  assert.match(notice, /overflow-wrap: anywhere/)

  assert.match(stack, /as\?: string/)
  assert.match(stack, /gap\?: number \| string/)
  assert.match(stack, /gap: 14/)
  assert.match(stack, /<component[\s\S]*:is="as"[\s\S]*class="inator-form-stack"/)
  assert.match(stack, /gap: var\(--inator-form-stack-gap, 14px\)/)
  assert.match(stack, /:deep\(\.n-input-number\)/)
  assert.match(stack, /:deep\(\.n-date-picker\)/)
})
