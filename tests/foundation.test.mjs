import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

function relativeLuminance(hex) {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    .map(channel => Number.parseInt(channel, 16) / 255)
    .map(channel => (
      channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4
    ))

  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(first, second) {
  const lighter = Math.max(relativeLuminance(first), relativeLuminance(second))
  const darker = Math.min(relativeLuminance(first), relativeLuminance(second))
  return (lighter + 0.05) / (darker + 0.05)
}

test('application scaffold avoids nested config and message providers', async () => {
  const [scaffold, layout] = await Promise.all([
    readFile(new URL('../src/components/AppScaffold.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppLayout.vue', import.meta.url), 'utf8'),
  ])

  assert.equal((scaffold.match(/<n-config-provider/g) ?? []).length, 1)
  assert.equal((scaffold.match(/<n-message-provider/g) ?? []).length, 1)
  assert.equal((scaffold.match(/<n-dialog-provider/g) ?? []).length, 2)
  assert.match(scaffold, /<AppLayout[\s\S]*:locale="locale \|\| enUS"[\s\S]*:date-locale="dateLocale \|\| dateEnUS"/)
  assert.equal((layout.match(/<n-config-provider/g) ?? []).length, 1)
  assert.equal((layout.match(/<n-message-provider/g) ?? []).length, 1)
  assert.doesNotMatch(layout, /<n-dialog-provider/)
})

test('version footer renders the canonical API version without legacy reconstruction', async () => {
  const [versionFooter, brandFooter, authPage, scaffold] = await Promise.all([
    readFile(new URL('../src/components/VersionFooter.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/BrandFooter.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/auth/AuthPageTemplate.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/AppScaffold.vue', import.meta.url), 'utf8'),
  ])

  assert.match(versionFooter, /fetch\('\/api\/version'\)/)
  assert.match(versionFooter, /typeof payload\.version === 'string'/)
  assert.match(versionFooter, /\{\{ version \}\}/)
  assert.doesNotMatch(
    versionFooter,
    /commits_since_tag|versionFull|semver-count|payload\.tag|payload\.commit|payload\.full/,
  )

  for (const source of [versionFooter, brandFooter, authPage, scaffold]) {
    assert.doesNotMatch(source, /versionDisplay|version-display|semver-count/)
  }
})

test('small footer text meets WCAG AA on desktop and mobile shell surfaces', async () => {
  const [base, layout, brandFooter, versionFooter] = await Promise.all([
    readFile(new URL('../src/styles/base.css', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppLayout.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/BrandFooter.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/VersionFooter.vue', import.meta.url), 'utf8'),
  ])

  const footerColor = base.match(/--inator-brand-footer-color:\s*(#[\da-f]{6})/i)?.[1]
  const desktopSurface = layout.match(/siderColor:\s*'(#[\da-f]{6})'/i)?.[1]
  const mobileSurface = layout.match(/modalColor:\s*'(#[\da-f]{6})'/i)?.[1]

  assert.ok(footerColor)
  assert.ok(desktopSurface)
  assert.ok(mobileSurface)
  assert.ok(contrastRatio(footerColor, desktopSurface) >= 4.5)
  assert.ok(contrastRatio(footerColor, mobileSurface) >= 4.5)

  for (const source of [layout, brandFooter, versionFooter]) {
    assert.match(source, /var\(--inator-brand-footer-color, #898992\)/)
  }
})

test('shell and page primitives share the canonical 767px mobile breakpoint', async () => {
  const files = [
    '../src/styles/base.css',
    '../src/components/PageHeader.vue',
    '../src/components/PageShell.vue',
    '../src/components/FloatingActionButton.vue',
  ]
  const sources = await Promise.all(files.map((path) => readFile(new URL(path, import.meta.url), 'utf8')))

  for (const source of sources) {
    assert.match(source, /@media \(max-width: 767px\)/)
    assert.doesNotMatch(source, /@media \(max-width: 760px\)/)
  }

  const constants = await readFile(new URL('../src/constants.ts', import.meta.url), 'utf8')
  assert.match(constants, /INATOR_MOBILE_BREAKPOINT = 767/)
})

test('mobile navigation keeps utility actions and footer at the viewport bottom', async () => {
  const layout = await readFile(
    new URL('../src/layout/AppLayout.vue', import.meta.url),
    'utf8',
  )

  assert.match(layout, /:body-content-style="mobileDrawerBodyContentStyle"/)
  assert.doesNotMatch(layout, /<n-drawer-content[\s\S]{0,240}:body-style=/)
  assert.match(
    layout,
    /const mobileDrawerBodyContentStyle:[\s\S]*\.\.\.siderContentStyle[\s\S]*boxSizing: 'border-box'[\s\S]*padding: '0'/,
  )
  assert.match(
    layout,
    /const menuScrollStyle:[\s\S]*flex: '1'[\s\S]*minHeight: '0'[\s\S]*overflowY: 'auto'/,
  )
  assert.match(
    layout,
    /const bottomNavStyle:[\s\S]*marginTop: 'auto'[\s\S]*flexShrink: '0'/,
  )
  assert.match(
    layout,
    /max\(12px, env\(safe-area-inset-bottom, 0px\)\)/,
  )
})
