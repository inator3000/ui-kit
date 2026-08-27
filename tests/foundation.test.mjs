import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

async function readAppLayoutSources() {
  const [facade, desktop, mobile, focus, geometry, styles] = await Promise.all([
    readFile(new URL('../src/layout/AppLayout.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppDesktopLayout.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppMobileLayout.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppFocusLayout.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/useAppContentLayout.ts', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/appLayout.css', import.meta.url), 'utf8'),
  ])
  return { facade, desktop, mobile, focus, geometry, styles }
}

test('auth guidance keeps useful copy as an explicit page-header exception', async () => {
  const [branding, dashboard, migration] = await Promise.all([
    readFile(new URL('../docs/branding.md', import.meta.url), 'utf8'),
    readFile(new URL('../docs/dashboard.md', import.meta.url), 'utf8'),
    readFile(new URL('../docs/migration.md', import.meta.url), 'utf8'),
  ])

  assert.match(branding, /Auth screens are the intentional exception/)
  assert.match(branding, /headline="Sign in"/)
  assert.match(branding, /tagline="Your library is waiting\."/)
  assert.match(branding, />Create account<\/router-link>/)
  assert.match(dashboard, /Public login and[\s\S]*intentional exception/)
  assert.match(migration, /auth cards should include a clear[\s\S]*action headline/)
})

test('shared auth fields enforce backend request bounds before submit', async () => {
  const [field, signIn, signUp] = await Promise.all([
    readFile(new URL('../src/components/auth/FloatingField.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/auth/SignInForm.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/auth/SignUpForm.vue', import.meta.url), 'utf8'),
  ])

  assert.match(field, /:maxlength="maxlength"/)
  assert.match(field, /maxlength\?:\s+number/)
  assert.match(signIn, /:maxlength="64"/)
  assert.match(signIn, /:maxlength="72"/)
  assert.match(signIn, /new TextEncoder\(\)\.encode\(value\)\.length/)
  assert.match(signIn, /!passwordTooLong\.value/)
  assert.match(signUp, /:maxlength="64"/)
  assert.match(signUp, /:maxlength="255"/)
  assert.match(signUp, /:maxlength="72"/)
  assert.match(signUp, /inviteTooLong/)
  assert.match(signUp, /emailTooLong/)
  assert.match(signUp, /passwordTooLong/)
})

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

test('brand footer intentionally stays visually quiet', async () => {
  const [base, { desktop, mobile }, brandFooter, versionFooter] = await Promise.all([
    readFile(new URL('../src/styles/base.css', import.meta.url), 'utf8'),
    readAppLayoutSources(),
    readFile(new URL('../src/components/BrandFooter.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/components/VersionFooter.vue', import.meta.url), 'utf8'),
  ])

  assert.match(base, /Intentional product choice:[\s\S]*Do not brighten it for contrast/)
  assert.match(base, /--inator-brand-footer-color:\s*#555;/)

  for (const source of [desktop, mobile, brandFooter, versionFooter]) {
    assert.match(source, /var\(--inator-brand-footer-color, #555\)/)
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
  const { mobile, geometry } = await readAppLayoutSources()

  assert.match(mobile, /:body-content-style="mobileDrawerBodyContentStyle"/)
  assert.doesNotMatch(mobile, /<n-drawer-content[\s\S]{0,240}:body-style=/)
  assert.match(
    geometry,
    /const mobileDrawerBodyContentStyle:[\s\S]*\.\.\.siderContentStyle[\s\S]*boxSizing: 'border-box'[\s\S]*padding: '0'/,
  )
  assert.match(
    geometry,
    /const menuScrollStyle:[\s\S]*flex: '1'[\s\S]*minHeight: '0'[\s\S]*overflowY: 'auto'/,
  )
  assert.match(
    geometry,
    /const bottomNavStyle:[\s\S]*marginTop: 'auto'[\s\S]*flexShrink: '0'/,
  )
  assert.match(
    mobile,
    /max\(12px, env\(safe-area-inset-bottom, 0px\)\)/,
  )
  assert.match(mobile, /Keep Naive UI's default mobile menu indent/)
  assert.doesNotMatch(mobile, /:root-indent="16"|:indent="16"/)
})

test('desktop and mobile application shells share one canonical content background', async () => {
  const [base, { mobile, geometry, styles }] = await Promise.all([
    readFile(new URL('../src/styles/base.css', import.meta.url), 'utf8'),
    readAppLayoutSources(),
  ])

  assert.match(
    base,
    /--inator-app-content-background:\s*var\(--color-surface-0\);/,
  )
  assert.match(
    geometry,
    /const desktopContentStyle = computed<[\s\S]*background: 'var\(--inator-app-content-background, #18181c\)'/,
  )
  assert.match(mobile, /class="ak-app-mobile-layout"/)
  assert.match(
    styles,
    /\.ak-app-mobile-layout,[\s\S]*\.ak-app-mobile-content-scroll\s*\{[\s\S]*background: var\(--inator-app-content-background, #18181c\);/,
  )
  assert.match(
    styles,
    /\.ak-app-mobile-focus\s*\{[\s\S]*background: var\(--inator-app-content-background, #18181c\);/,
  )
})

test('application scaffold exposes a first-class full-surface content mode', async () => {
  const [scaffold, { facade, geometry, styles }] = await Promise.all([
    readFile(new URL('../src/components/AppScaffold.vue', import.meta.url), 'utf8'),
    readAppLayoutSources(),
  ])

  assert.match(scaffold, /contentMode\?: 'page' \| 'surface'/)
  assert.match(scaffold, /:content-mode="contentMode"/)
  assert.match(scaffold, /:content-max-width="contentMaxWidth"/)
  assert.match(scaffold, /compactHeightFocus\?: boolean/)
  assert.match(scaffold, /compactHeightFocus: true/)
  assert.match(scaffold, /:compact-height-focus="compactHeightFocus"/)
  assert.match(scaffold, /desktopFocus\?: boolean/)
  assert.match(scaffold, /desktopFocus: false/)
  assert.match(scaffold, /:desktop-focus="desktopFocus"/)
  assert.match(facade, /contentMode\?: 'page' \| 'surface'/)
  assert.match(facade, /contentMode: 'page'/)
  assert.match(geometry, /padding: surfaceContent\.value \? '0' : '24px'/)
  assert.match(styles, /\.ak-app-content-frame--surface > \*/)
})

test('application scaffold forwards the collapsed desktop brand asset contract', async () => {
  const [scaffold, { desktop }] = await Promise.all([
    readFile(new URL('../src/components/AppScaffold.vue', import.meta.url), 'utf8'),
    readAppLayoutSources(),
  ])

  assert.match(scaffold, /faviconSrc\?: string/)
  assert.match(scaffold, /faviconAlt\?: string/)
  assert.match(scaffold, /faviconSize\?: number/)
  assert.match(scaffold, /faviconSrc: '\/favicon\.svg'/)
  assert.match(scaffold, /faviconAlt: 'App icon'/)
  assert.match(scaffold, /faviconSize: 32/)
  assert.match(scaffold, /:favicon-src="faviconSrc"/)
  assert.match(scaffold, /:favicon-alt="faviconAlt"/)
  assert.match(scaffold, /:favicon-size="faviconSize"/)
  assert.match(desktop, /v-if="collapsed"[\s\S]*:src="faviconSrc"[\s\S]*:alt="faviconAlt"[\s\S]*:width="faviconSize"[\s\S]*:height="faviconSize"/)
})

test('desktop full-surface content has a definite viewport-height chain', async () => {
  const { facade, desktop, geometry, styles } = await readAppLayoutSources()

  // Consumers can preserve desktop navigation at every viewport height, so
  // compact-height focus is an explicit, forwarded compatibility control.
  assert.match(
    facade,
    /compactHeightFocus\?: boolean/,
  )
  assert.match(facade, /compactHeightFocus: true/)
  assert.match(facade, /const isCompactHeight = useMediaQuery\('\(max-height: 540px\)'\)/)
  assert.match(
    facade,
    /isMobile\.value \|\| \(props\.compactHeightFocus && isCompactHeight\.value\)/,
  )
  assert.match(
    geometry,
    /const desktopLayoutStyle:[\s\S]*\.\.\.viewportHeightStyle[\s\S]*overflow: 'hidden'/,
  )
  assert.match(
    geometry,
    /const desktopContentStyle = computed<[\s\S]*height: surfaceContent\.value \? '100%' : undefined[\s\S]*maxHeight: surfaceContent\.value \? '100%' : undefined/,
  )
  assert.match(
    geometry,
    /const desktopContentBodyStyle = computed<CSSProperties \| undefined>[\s\S]*display: 'flex'[\s\S]*height: '100%'[\s\S]*minHeight: '0'[\s\S]*overflow: 'hidden'/,
  )
  assert.match(
    desktop,
    /<n-layout-content[\s\S]*:content-style="desktopContentBodyStyle"[\s\S]*class="ak-app-content-frame"[\s\S]*:style="contentFrameStyle"/,
  )
  assert.match(
    geometry,
    /const contentFrameStyle = computed<[\s\S]*width: '100%'[\s\S]*height: '100%'[\s\S]*minHeight: '0'/,
  )
  assert.match(
    styles,
    /\.ak-app-content-frame--surface > \*[\s\S]*flex: 1 1 auto;[\s\S]*min-height: 0;/,
  )
})

test('desktop focus is explicit and preserves existing application shells by default', async () => {
  const [scaffold, layout] = await Promise.all([
    readFile(new URL('../src/components/AppScaffold.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/layout/AppLayout.vue', import.meta.url), 'utf8'),
  ])

  assert.match(scaffold, /desktopFocus\?: boolean/)
  assert.match(scaffold, /desktopFocus: false/)
  assert.match(scaffold, /:desktop-focus="desktopFocus"/)
  assert.match(layout, /desktopFocus\?: boolean/)
  assert.match(layout, /desktopFocus: false/)
  assert.match(
    layout,
    /props\.desktopFocus \|\| isMobile\.value \|\| \(props\.compactHeightFocus && isCompactHeight\.value\)/,
  )
  assert.match(layout, /v-if="!isMobile && !immersiveFocus"/)
  assert.match(layout, /v-else-if="immersiveFocus"/)
})

test('mobile full-surface content bypasses the page pull-to-refresh wrapper', async () => {
  const { mobile } = await readAppLayoutSources()

  // PullToRefresh intentionally uses min-height so ordinary pages can grow.
  // A map/canvas surface needs a direct percentage-height child instead.
  assert.match(
    mobile,
    /v-if="surfaceContent"[\s\S]*class="ak-app-content-frame ak-app-content-frame--surface"[\s\S]*<slot \/>[\s\S]*<PullToRefresh[\s\S]*v-else/,
  )
})

test('pull-to-refresh keeps presentation separate from its gesture state machine', async () => {
  const [component, gesture] = await Promise.all([
    readFile(new URL('../src/components/PullToRefresh.vue', import.meta.url), 'utf8'),
    readFile(new URL('../src/composables/usePullToRefreshGesture.ts', import.meta.url), 'utf8'),
  ])

  assert.match(component, /usePullToRefreshGesture\(/)
  assert.doesNotMatch(component, /document\.addEventListener\('touch/)
  assert.match(gesture, /document\.addEventListener\('touchmove'/)
  assert.ok(component.split('\n').length <= 190)
  assert.ok(gesture.split('\n').length <= 330)
})

test('mobile top bar keeps branding beside the required menu control', async () => {
  const { desktop, mobile } = await readAppLayoutSources()
  const brandOutlets = `${desktop}\n${mobile}`.match(/<slot\b[^>]*\bname="brand"/g) ?? []
  const mobileTopBar = mobile.match(/<!-- MOBILE standard layout -->([\s\S]*?)<n-drawer/)?.[1] ?? ''

  assert.equal(brandOutlets.length, 3)
  assert.match(desktop, /<!-- DESKTOP layout -->[\s\S]*<slot v-else name="brand"/)
  assert.match(mobile, /<n-drawer[\s\S]*<slot name="brand"/)
  assert.match(mobileTopBar, /<slot name="brand"/)
  assert.match(mobileTopBar, /aria-label="Open menu"[\s\S]*<slot name="brand"/)
})

test('every clickable layout brand is a keyboard-operable home button', async () => {
  const { facade, desktop, mobile, styles } = await readAppLayoutSources()
  const brandButtons = `${desktop}\n${mobile}`.match(
    /<button[^>]*class="ak-app-brand-home ak-app-brand-home--(?:desktop|mobile|drawer)"[^>]*>[\s\S]*?<\/button>/g,
  ) ?? []

  assert.equal(brandButtons.length, 3)
  for (const button of brandButtons) {
    assert.match(button, /type="button"/)
    assert.match(button, /:aria-label="homeAriaLabel"/)
    assert.match(button, /<slot (?:v-else )?name="brand"/)
  }
  assert.match(facade, /homeAriaLabel\?: string/)
  assert.match(facade, /homeAriaLabel: 'Go to home'/)
  assert.match(facade, /function goHome\(closeDrawer = false\)/)
  assert.match(styles, /\.ak-app-brand-home:focus-visible/)
  assert.doesNotMatch(`${desktop}\n${mobile}`, /<div[^>]*@click="(?:router\.push|.*goHome)/)
})

test('AppLayout delegates bounded desktop, mobile, focus, and geometry internals', async () => {
  const { facade, desktop, mobile, focus, geometry } = await readAppLayoutSources()

  assert.match(facade, /import AppDesktopLayout from '.\/AppDesktopLayout\.vue'/)
  assert.match(facade, /import AppMobileLayout from '.\/AppMobileLayout\.vue'/)
  assert.match(facade, /import AppFocusLayout from '.\/AppFocusLayout\.vue'/)
  const publicBrandOutlets = facade.match(/<slot\b[^>]*\bname="brand"[^>]*:collapsed=/g) ?? []
  assert.equal(publicBrandOutlets.length, 2)
  assert.doesNotMatch(facade, /<n-layout-sider|<n-drawer|<PullToRefresh/)
  assert.match(desktop, /<n-layout-sider/)
  assert.doesNotMatch(desktop, /<n-drawer|<PullToRefresh/)
  assert.match(mobile, /<n-drawer/)
  assert.match(mobile, /<PullToRefresh/)
  assert.doesNotMatch(mobile, /<n-layout-sider/)
  assert.match(desktop, /useAppContentLayout\(/)
  assert.match(mobile, /useAppContentLayout\(/)
  assert.match(geometry, /export function useAppContentLayout\(/)
  assert.match(focus, /class="ak-app-mobile-focus"/)

  assert.ok(facade.split('\n').length <= 230)
  assert.ok(desktop.split('\n').length <= 150)
  assert.ok(mobile.split('\n').length <= 190)
  assert.ok(focus.split('\n').length <= 30)
  assert.ok(geometry.split('\n').length <= 130)
})
