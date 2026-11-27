// Settings → Security → Sessions as the account's owner meets it: where the
// account is signed in (this device first, badged), each other session with
// its browser, system, address and when it was last active, signed out one by
// one or all at once after a question; signing this device out asks too and
// tells the application, which then leaves for the sign-in page.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, settle } from './support/dom.mjs'

const { createApp, h } = await import('vue')
const { default: SettingsSessionsPage } = await loadModule('/src/v2/components/SettingsSessionsPage.vue')
const { default: ConfirmHost } = await loadModule('/src/v2/components/ConfirmHost.vue')
const { default: Toaster } = await loadModule('/src/v2/components/Toaster.vue')
const { clearToasts } = await loadModule('/src/v2/toast.ts')
after(closeDom)

let mounted
afterEach(async () => {
  clearToasts()
  mounted?.unmount()
  mounted = undefined
  await new Promise(resolve => setTimeout(resolve, 250))
  await settle()
})

const minutesAgo = minutes => new Date(Date.now() - minutes * 60_000).toISOString()

const LAPTOP = {
  id: 's-laptop',
  current: true,
  created_at: minutesAgo(60 * 24 * 3),
  last_active_at: minutesAgo(2),
  expires_at: minutesAgo(-60 * 24 * 27),
  ip_address: '203.0.113.7',
  user_agent: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
  browser: 'Firefox',
  os: 'Linux',
  device: 'desktop',
}
const PHONE = {
  ...LAPTOP,
  id: 's-phone',
  current: false,
  last_active_at: minutesAgo(60 * 5),
  ip_address: '198.51.100.4',
  browser: 'Safari',
  os: 'iOS',
  device: 'mobile',
}
// A session from before the application recorded the browser.
const OLD = {
  ...LAPTOP,
  id: 's-old',
  current: false,
  last_active_at: minutesAgo(60 * 24 * 2),
  ip_address: null,
  user_agent: null,
  browser: null,
  os: null,
  device: null,
}

function server(sessions, { failList = false, failRevoke = false } = {}) {
  const calls = []
  let live = [...sessions]
  return {
    calls,
    routes: {
      async list() {
        calls.push('list')
        if (failList) throw new Error('Network down')
        return live.map(one => ({ ...one }))
      },
      async revoke({ id }) {
        calls.push(`revoke ${id}`)
        if (failRevoke) throw new Error('Server said no')
        live = live.filter(one => one.id !== id)
        return { ok: true }
      },
      async revokeOthers() {
        calls.push('revoke-others')
        const before = live.length
        live = live.filter(one => one.current)
        return { ok: true, revoked: before - live.length }
      },
    },
  }
}

async function mountPage(props) {
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({ render: () => [h(Toaster), h(SettingsSessionsPage, props), h(ConfirmHost)] })
  app.mount(root)
  for (let i = 0; i < 4; i += 1) await settle()
  mounted = { unmount: () => { app.unmount(); root.remove() } }
}

const words = (scope = document.body) => scope.textContent.replace(/\s+/g, ' ').trim()
const rows = () => [...document.querySelectorAll('.ik-settings-sessions .ik-settings-row')]
const rowOf = label => rows().find(row => words(row).includes(label))
const buttonIn = (scope, label) => [...scope.querySelectorAll('button')].find(one => words(one) === label)
const question = () => document.querySelector('dialog[open]')

async function answer(label) {
  const asked = question()
  assert.ok(asked, 'a question is asked')
  buttonIn(asked, label).click()
  await new Promise(resolve => setTimeout(resolve, 300))
  for (let i = 0; i < 3; i += 1) await settle()
}

test('this device comes first with its badge; each session says its browser, system, address and last activity', async () => {
  const { routes } = server([PHONE, LAPTOP])
  await mountPage({ routes })

  const [first, second] = rows()
  assert.match(words(first), /Firefox on Linux/)
  assert.match(words(first), /This device/)
  assert.match(words(first), /203\.0\.113\.7/)
  assert.match(words(first), /active now|Active now/i)
  assert.match(words(second), /Safari on iOS/)
  assert.doesNotMatch(words(second), /This device/)
  assert.match(words(second), /198\.51\.100\.4/)
  assert.match(words(second), /5 h ago/)
  assert.ok(buttonIn(second, 'Sign out'), 'another session has Sign out')
})

test('a session the server could not describe is an unknown device, with no address', async () => {
  const { routes } = server([LAPTOP, OLD])
  await mountPage({ routes })

  const old = rowOf('Unknown device')
  assert.ok(old, words())
  assert.doesNotMatch(words(old), /null|undefined/)
  assert.match(words(old), /2 d ago/)
})

test('signing another session out ends it without leaving this one', async () => {
  const { routes, calls } = server([LAPTOP, PHONE])
  const signedOut = []
  await mountPage({ routes, onSignedOut: () => signedOut.push(true) })

  buttonIn(rowOf('Safari on iOS'), 'Sign out').click()
  for (let i = 0; i < 4; i += 1) await settle()

  assert.ok(calls.includes('revoke s-phone'), calls.join())
  assert.equal(rowOf('Safari on iOS'), undefined)
  assert.ok(rowOf('Firefox on Linux'))
  assert.deepEqual(signedOut, [])
})

test('"Sign out all other sessions" asks first; Cancel ends nothing, confirming leaves only this device', async () => {
  const { routes, calls } = server([LAPTOP, PHONE, OLD])
  await mountPage({ routes })
  const all = buttonIn(document.body, 'Sign out all other sessions')
  assert.ok(all, words())

  all.click()
  await settle()
  assert.match(words(question()), /2 other sessions/)
  await answer('Cancel')
  assert.ok(!calls.includes('revoke-others'))
  assert.equal(rows().length, 3)

  buttonIn(document.body, 'Sign out all other sessions').click()
  await settle()
  await answer('Sign out all')

  assert.ok(calls.includes('revoke-others'))
  assert.equal(rows().length, 1)
  assert.ok(rowOf('Firefox on Linux'))
  assert.match(words(), /no other sessions/i)
  assert.equal(buttonIn(document.body, 'Sign out all other sessions')?.disabled ?? true, true)
})

test('signing this device out asks, then tells the application', async () => {
  const { routes, calls } = server([LAPTOP, PHONE])
  const signedOut = []
  await mountPage({ routes, onSignedOut: () => signedOut.push(true) })

  buttonIn(rowOf('This device'), 'Sign out').click()
  await settle()
  assert.match(words(question()), /sign.* out of this device|this device/i)
  await answer('Cancel')
  assert.deepEqual(signedOut, [])
  assert.ok(!calls.includes('revoke s-laptop'))

  buttonIn(rowOf('This device'), 'Sign out').click()
  await settle()
  await answer('Sign out')

  assert.ok(calls.includes('revoke s-laptop'))
  assert.deepEqual(signedOut, [true])
})

test('a list that could not load says so with Try again, not "no sessions"', async () => {
  const { routes, calls } = server([LAPTOP], { failList: true })
  await mountPage({ routes })

  assert.match(words(), /Network down/)
  assert.doesNotMatch(words(), /no other sessions/i)
  assert.ok(buttonIn(document.body, 'Try again'))
  assert.equal(calls.filter(one => one === 'list').length, 1)
})

test('a refused sign-out is said and the session stays listed', async () => {
  const { routes } = server([LAPTOP, PHONE], { failRevoke: true })
  await mountPage({ routes })

  buttonIn(rowOf('Safari on iOS'), 'Sign out').click()
  for (let i = 0; i < 4; i += 1) await settle()

  assert.ok(rowOf('Safari on iOS'))
  assert.match(words(), /Server said no|Couldn.t sign/)
})

test('the other sessions come newest activity first, and a phone is drawn unlike a computer', async () => {
  const { routes } = server([OLD, LAPTOP, PHONE])
  await mountPage({ routes })

  assert.deepEqual(rows().map(row => (words(row).match(/Firefox on Linux|Safari on iOS|Unknown device/) ?? [''])[0]), [
    'Firefox on Linux', 'Safari on iOS', 'Unknown device',
  ])
  const icon = label => rowOf(label).querySelector('.ik-settings-row__icon').innerHTML
  assert.ok(icon('Safari on iOS').includes('<svg'), 'a phone has an icon')
  assert.notEqual(icon('Safari on iOS'), icon('Firefox on Linux'))
})

test('each session says how it signed in: Password, the single sign-on provider by name, or nothing when the server does not know', async () => {
  const { routes } = server([
    { ...LAPTOP, auth_method: 'sso', auth_provider: 'Authentik' },
    { ...PHONE, auth_method: 'password', auth_provider: null },
    // Single sign-on whose provider has no name of its own.
    { ...PHONE, id: 's-tablet', browser: 'Chrome', os: 'Android', device: 'tablet', auth_method: 'sso', auth_provider: null },
    // The default login button label is the generic name itself.
    { ...PHONE, id: 's-desk', browser: 'Edge', os: 'Windows', device: 'desktop', auth_method: 'sso', auth_provider: 'SSO' },
    // In any case: OIDC_BUTTON_LABEL=sso.
    { ...PHONE, id: 's-mac', browser: 'Safari', os: 'macOS', device: 'desktop', auth_method: 'sso', auth_provider: 'sso' },
    // From before the application recorded it, or a server without it.
    { ...OLD },
  ])
  await mountPage({ routes })

  const chip = label => rowOf(label).querySelector('.ik-settings-sessions__method')
  assert.equal(words(chip('Firefox on Linux')), 'Authentik')
  assert.match(chip('Firefox on Linux').getAttribute('title'), /single sign-on.*Authentik|Authentik.*single sign-on/i)
  assert.equal(words(chip('Safari on iOS')), 'Password')
  assert.match(chip('Safari on iOS').getAttribute('title'), /password/i)
  assert.equal(words(chip('Chrome on Android')), 'SSO')
  assert.equal(chip('Chrome on Android').getAttribute('title'), 'Signed in with single sign-on')
  assert.equal(words(chip('Edge on Windows')), 'SSO')
  assert.equal(chip('Edge on Windows').getAttribute('title'), 'Signed in with single sign-on')
  assert.equal(words(chip('Safari on macOS')), 'SSO')
  assert.equal(chip('Safari on macOS').getAttribute('title'), 'Signed in with single sign-on')
  assert.equal(chip('Unknown device'), null)
  assert.doesNotMatch(words(rowOf('Unknown device')), /Unknown(?! device)|Password|SSO/)
  // The device stays the row's name: the method does not join it.
  assert.ok(buttonIn(rowOf('Safari on iOS'), 'Sign out'))
  assert.equal(
    buttonIn(rowOf('Safari on iOS'), 'Sign out').getAttribute('aria-label'),
    'Sign out Safari on iOS',
  )
})
