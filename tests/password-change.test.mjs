import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import {
  accessibleName,
  button,
  closeDom,
  dialog,
  loadModule,
  mount,
  pressEscape,
  settle,
  tabStops,
  type,
} from './support/dom.mjs'

const { default: PasswordChangeButton } = await loadModule(
  '/src/components/settings/PasswordChangeButton.vue',
)
const { usePasswordChange } = await loadModule('/src/composables/usePasswordChange.ts')
const { createApiClient } = await loadModule('/src/api/index.ts')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
})

/**
 * The kit's API client signed in as a browser tab, answering every request
 * with `respond` and recording what it was sent.
 */
function signedInApi(respond) {
  const requests = []
  const values = new Map()
  const api = createApiClient({
    baseUrl: '/api',
    storageNamespace: 'password',
    storage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key),
    },
    fetch: async (url, init) => {
      requests.push({
        url: String(url),
        method: init.method,
        authorization: new Headers(init.headers).get('Authorization'),
        body: JSON.parse(init.body),
      })
      return respond()
    },
  })
  api.setTokens('access-1', 'refresh-1')
  return { api, requests }
}

const noContent = () => new Response(null, { status: 204 })

function refusal(status, detail) {
  return () => new Response(JSON.stringify({ detail }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Mount the button the way an application's settings page does. */
function renderButton(respond, props = {}) {
  const { api, requests } = signedInApi(respond)
  const events = []
  const changes = []
  const manager = usePasswordChange({ api })
  mounted = mount(PasswordChangeButton, {
    manager,
    username: 'asuka',
    onChanged: (change) => {
      events.push('changed')
      changes.push(change)
    },
    onFailed: result => events.push(['failed', result.error.status]),
    ...props,
  })
  return { changes, events, manager, requests }
}

async function openDialog() {
  button('Change password').click()
  await settle()
  const modal = dialog()
  assert.ok(modal, 'the dialog did not open')
  return modal
}

function field(modal, name) {
  return modal.querySelector(`input[name="${name}"]`)
}

function fields(modal) {
  return {
    current: field(modal, 'current-password'),
    next: field(modal, 'new-password'),
    confirm: field(modal, 'confirm-password'),
  }
}

async function fill(modal, { current = 'old secret', next = 'new secret', confirm = next } = {}) {
  const inputs = fields(modal)
  type(inputs.current, current)
  type(inputs.next, next)
  type(inputs.confirm, confirm)
  await settle()
}

async function submit(modal) {
  button('Change password', modal).click()
  await settle()
}

function modalText(modal) {
  return modal.textContent.replace(/\s+/g, ' ').trim()
}

test('the button opens a dialog with empty current, new and confirm password fields', async () => {
  renderButton(noContent)
  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.equal(document.querySelectorAll('input[type="password"]').length, 0)

  const modal = await openDialog()

  assert.match(modalText(modal), /Change password/)
  assert.match(modalText(modal), /Other devices will be signed out\. API tokens keep working/)
  const inputs = fields(modal)
  for (const input of Object.values(inputs)) {
    assert.equal(input.type, 'password')
    assert.equal(input.value, '')
  }
  assert.equal(inputs.current.autocomplete, 'current-password')
  assert.equal(inputs.next.autocomplete, 'new-password')
  assert.equal(inputs.confirm.autocomplete, 'new-password')
  assert.ok(document.activeElement === inputs.current, 'the current password field is not focused')
})

test('the dialog names the signed-in account for password managers without showing it', async () => {
  renderButton(noContent)

  const modal = await openDialog()

  const account = modal.querySelector('input[autocomplete="username"]')
  assert.ok(account, 'no username field')
  assert.equal(account.value, 'asuka')
  assert.equal(account.hidden, true)
  assert.doesNotMatch(modalText(modal), /asuka/)
})

test('the empty password fields carry no stock placeholder', async () => {
  renderButton(noContent)

  const modal = await openDialog()

  // naive-ui fills an input without a placeholder with its locale's
  // "Please Input", which also ends up in the field's accessible name.
  assert.doesNotMatch(modalText(modal), /Please Input/)
  for (const input of Object.values(fields(modal))) {
    assert.equal(input.getAttribute('placeholder') ?? '', '')
  }
})

test('submitting posts the current and new password to /auth/password as the signed-in tab', async () => {
  const { requests } = renderButton(noContent)
  const modal = await openDialog()
  await fill(modal)

  await submit(modal)

  assert.deepEqual(requests, [{
    url: '/api/auth/password',
    method: 'POST',
    authorization: 'Bearer access-1',
    body: { current_password: 'old secret', new_password: 'new secret' },
  }])
})

test('pressing Enter in a field submits the form', async () => {
  const { requests } = renderButton(noContent)
  const modal = await openDialog()
  await fill(modal)

  modal.querySelector('form').requestSubmit()
  await settle()

  assert.equal(requests.length, 1)
})

test('a confirmation that differs from the new password is shown and sends nothing', async () => {
  const { requests } = renderButton(noContent)
  const modal = await openDialog()
  await fill(modal, { next: 'new secret', confirm: 'new secrte' })

  assert.match(modalText(modal), /The new passwords do not match\./)
  assert.equal(button('Change password', modal).disabled, true)
  modal.querySelector('form').requestSubmit()
  await settle()
  assert.deepEqual(requests, [])

  type(fields(modal).confirm, 'new secret')
  await settle()
  assert.doesNotMatch(modalText(modal), /do not match/)
  assert.equal(button('Change password', modal).disabled, false)
})

for (const [status, detail, shown] of [
  [400, {
    code: 'current_password_invalid',
    message: 'The current password is incorrect',
  }, 'The current password is incorrect'],
  [422, {
    code: 'password_policy_violation',
    message: 'The new password must be at least 6 characters and at most 72 UTF-8 bytes',
    params: { min_length: 6, max_bytes: 72 },
  }, 'The new password must be at least 6 characters and at most 72 UTF-8 bytes'],
  [429, {
    code: 'password_change_rate_limited',
    message: 'Too many password attempts',
  }, 'Too many password attempts'],
]) {
  test(`a ${status} refusal is shown in the open dialog and the typed passwords are kept`, async () => {
    const { events } = renderButton(refusal(status, detail))
    const modal = await openDialog()
    await fill(modal, { current: 'wrong secret' })

    await submit(modal)

    assert.ok(dialog() === modal, 'the dialog closed')
    assert.match(modalText(modal), new RegExp(shown))
    assert.equal(fields(modal).current.value, 'wrong secret')
    assert.equal(fields(modal).next.value, 'new secret')
    assert.deepEqual(events, [['failed', status]])
  })
}

test('a server failure is shown as the kit’s service-unavailable copy', async () => {
  renderButton(refusal(500, 'Traceback: something private'))
  const modal = await openDialog()
  await fill(modal)

  await submit(modal)

  assert.match(
    modalText(modal),
    /The service is temporarily unavailable\. Try again in a moment\./,
  )
  assert.doesNotMatch(modalText(modal), /Traceback/)
})

test('a successful change closes the dialog, reports it, and the next dialog is empty', async () => {
  const { events, manager } = renderButton(noContent)
  const modal = await openDialog()
  await fill(modal)

  await submit(modal)

  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.deepEqual(events, ['changed'])
  assert.equal(manager.currentPassword.value, '')
  assert.equal(manager.newPassword.value, '')
  assert.equal(manager.confirmPassword.value, '')

  const reopened = await openDialog()
  for (const input of Object.values(fields(reopened))) assert.equal(input.value, '')
})

test('cancelling after a refusal forgets the typed passwords and the error', async () => {
  const { manager } = renderButton(refusal(400, {
    code: 'current_password_invalid',
    message: 'The current password is incorrect',
  }))
  const modal = await openDialog()
  await fill(modal, { current: 'wrong secret' })
  await submit(modal)
  assert.match(modalText(modal), /The current password is incorrect/)

  button('Cancel', modal).click()
  await settle()
  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.equal(manager.currentPassword.value, '')
  assert.equal(manager.error.value, null)

  const reopened = await openDialog()
  assert.doesNotMatch(modalText(reopened), /incorrect/)
  for (const input of Object.values(fields(reopened))) assert.equal(input.value, '')
})

test('Escape closes the dialog and forgets what was typed', async () => {
  const { manager } = renderButton(noContent)
  const modal = await openDialog()
  await fill(modal, { next: 'new secret', confirm: 'mismatch' })

  pressEscape()
  await settle()
  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.equal(manager.newPassword.value, '')

  const reopened = await openDialog()
  assert.doesNotMatch(modalText(reopened), /do not match/)
  for (const input of Object.values(fields(reopened))) assert.equal(input.value, '')
})

test('the dialog cannot be dismissed while the change is in flight', async () => {
  let answer
  const { events } = renderButton(() => new Promise(resolve => { answer = resolve }))
  const modal = await openDialog()
  await fill(modal)
  await submit(modal)

  assert.equal(button('Cancel', modal).disabled, true)
  pressEscape()
  await settle()
  assert.ok(dialog() === modal, 'the dialog closed')

  answer(noContent())
  await settle()
  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.deepEqual(events, ['changed'])
})

test('without the API token checkbox the dialog says API tokens keep working', async () => {
  renderButton(noContent)

  const text = modalText(await openDialog())

  assert.match(text, /Other devices will be signed out\. API tokens keep working; revoke any you don’t recognise\./)
})

test('with revokesTokens the dialog says API tokens are revoked too', async () => {
  // For a backend built with backend-kit token_revoked_on_password_change:
  // telling the user their tokens keep working would be false.
  renderButton(noContent, { revokesTokens: true })

  const text = modalText(await openDialog())

  assert.match(text, /Other devices will be signed out and every API token will be revoked\./)
  assert.doesNotMatch(text, /keep working/)
})

test('an application description wins over the revokesTokens copy', async () => {
  renderButton(noContent, { revokesTokens: true, description: 'Your sessions end.' })

  const text = modalText(await openDialog())

  assert.match(text, /Your sessions end\./)
  assert.doesNotMatch(text, /API token/)
})

const REVOKE_LABEL = 'Also revoke all API tokens'

function revokeSwitch(modal) {
  return [...modal.querySelectorAll('[role="switch"]')]
    .find(candidate => accessibleName(candidate) === REVOKE_LABEL)
}

function isOn(control) {
  return control.matches('input') ? control.checked : control.getAttribute('aria-checked') === 'true'
}

function description(control) {
  return (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
    .map(id => document.getElementById(id)?.textContent ?? '')
    .join(' ').replace(/\s+/g, ' ').trim()
}

test('without offerTokenRevocation the dialog has no API token switch', async () => {
  renderButton(noContent)

  const modal = await openDialog()

  assert.equal(modal.querySelectorAll('input[type="checkbox"], [role="checkbox"], [role="switch"]').length, 0)
  assert.doesNotMatch(modalText(modal), /Also revoke/)
})

test('the offered API token switch is named, off, and a change with it off sends no revocation', async () => {
  const { requests } = renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()

  const control = revokeSwitch(modal)
  assert.ok(control, `no switch named "${REVOKE_LABEL}"`)
  assert.equal(isOn(control), false)
  await fill(modal)
  await submit(modal)

  assert.deepEqual(requests.map(request => request.body), [
    { current_password: 'old secret', new_password: 'new secret' },
  ])
})

test('the switch says what revoking the API tokens breaks', async () => {
  renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()

  assert.equal(description(revokeSwitch(modal)), 'Scripts and integrations that use them stop working.')
})

test('the switch label and description follow the application\'s copy', async () => {
  renderButton(noContent, {
    offerTokenRevocation: true,
    revokeTokensLabel: 'Revoke API keys too',
    revokeTokensDescription: 'Your scripts sign in again.',
  })
  const modal = await openDialog()

  const control = [...modal.querySelectorAll('[role="switch"]')]
    .find(candidate => accessibleName(candidate) === 'Revoke API keys too')
  assert.ok(control, 'no switch named "Revoke API keys too"')
  assert.equal(description(control), 'Your scripts sign in again.')
})

test('with the switch offered the text above it stays the same whether it is on or not', async () => {
  // The switch itself says what happens to API tokens; text that changed
  // with it would jump while the user decides.
  renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()
  const textAboveSwitch = () => modalText(modal).split(REVOKE_LABEL)[0]

  assert.match(textAboveSwitch(), /Other devices will be signed out\./)
  assert.doesNotMatch(textAboveSwitch(), /API token/)
  revokeSwitch(modal).click()
  await settle()

  assert.equal(isOn(revokeSwitch(modal)), true)
  assert.match(textAboveSwitch(), /Other devices will be signed out\./)
  assert.doesNotMatch(textAboveSwitch(), /API token/)
})

test('turning the switch on asks the backend to revoke every API token', async () => {
  const { requests } = renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()

  revokeSwitch(modal).click()
  await settle()
  assert.equal(isOn(revokeSwitch(modal)), true)
  await fill(modal)
  await submit(modal)

  assert.deepEqual(requests.map(request => request.body), [
    { current_password: 'old secret', new_password: 'new secret', revoke_api_tokens: true },
  ])
})

// Space itself is the browser's: movieinator3000's Playwright spec presses it
// in Chromium. Here: Tab reaches the switch right after the last field.
test('Tab goes from the confirmation field to the switch', async () => {
  renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()

  const stops = tabStops(modal)
  const confirm = stops.indexOf(field(modal, 'confirm-password'))
  assert.notEqual(confirm, -1)
  // A boolean: assert's diff of two DOM nodes never finishes.
  assert.ok(stops[confirm + 1] === revokeSwitch(modal), 'Tab does not land on the switch after the last field')
})

test('a click anywhere on the row, its text included, turns the switch on and off', async () => {
  const { requests } = renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()
  const text = [...modal.querySelectorAll('span')].find(span => span.textContent === 'Scripts and integrations that use them stop working.')

  text.click()
  await settle()
  assert.equal(isOn(revokeSwitch(modal)), true)
  text.click()
  await settle()
  assert.equal(isOn(revokeSwitch(modal)), false)
  text.click()
  await fill(modal)
  await submit(modal)

  assert.equal(requests.at(-1).body.revoke_api_tokens, true)
})

test('the switch cannot be changed while the change is in flight', async () => {
  let finish
  const { requests } = renderButton(
    () => new Promise(resolve => { finish = () => resolve(noContent()) }),
    { offerTokenRevocation: true },
  )
  const modal = await openDialog()
  await fill(modal)
  await submit(modal)

  const control = revokeSwitch(modal)
  control.click()
  await settle()
  assert.equal(isOn(revokeSwitch(modal)), false)
  assert.equal(control.getAttribute('aria-disabled') === 'true' || control.hasAttribute('disabled')
    || control.classList.contains('n-switch--disabled'), true)
  finish()
  await settle()
  assert.equal('revoke_api_tokens' in requests[0].body, false)
})

test('a refused change keeps the switch on; a successful one turns it off for the next dialog', async () => {
  let answer = refusal(400, {
    code: 'current_password_invalid',
    message: 'The current password is incorrect',
  })
  const { requests } = renderButton(() => answer(), { offerTokenRevocation: true })
  const modal = await openDialog()
  revokeSwitch(modal).click()
  await fill(modal, { current: 'wrong secret' })

  await submit(modal)
  assert.match(modalText(modal), /The current password is incorrect/)
  assert.equal(isOn(revokeSwitch(modal)), true)

  answer = noContent
  type(fields(modal).current, 'old secret')
  await settle()
  await submit(modal)
  assert.ok(dialog() === undefined, 'the dialog is open')
  assert.equal(requests.at(-1).body.revoke_api_tokens, true)

  const reopened = await openDialog()
  assert.equal(isOn(revokeSwitch(reopened)), false)
})

test('cancelling turns the switch off for the next dialog', async () => {
  renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()
  revokeSwitch(modal).click()
  await settle()

  button('Cancel', modal).click()
  await settle()

  const reopened = await openDialog()
  assert.equal(isOn(revokeSwitch(reopened)), false)
})

test('a test that finds the option as the checkbox inside its label still finds and ticks it', async () => {
  // What steaminator3000 and netruninator3000 tests do (0.6.7 Upgrading).
  const { requests } = renderButton(noContent, { offerTokenRevocation: true })
  const modal = await openDialog()
  const label = [...modal.querySelectorAll('label')]
    .find(candidate => candidate.textContent.includes('Also revoke all API tokens'))
  const box = label?.querySelector('input[type="checkbox"]')
  assert.ok(box, 'no checkbox inside a label with the text')
  assert.ok(box === modal.querySelector('input[name="revoke-api-tokens"]'), 'the checkbox lost its name')

  box.click()
  await fill(modal)
  await submit(modal)

  assert.equal(requests.at(-1).body.revoke_api_tokens, true)
})

test('with revokesTokens there is no switch: every change already revokes the tokens', async () => {
  renderButton(noContent, { offerTokenRevocation: true, revokesTokens: true })

  const modal = await openDialog()

  assert.equal(modal.querySelectorAll('[role="switch"], input[type="checkbox"]').length, 0)
  assert.match(modalText(modal), /every API token will be revoked/)
})

test('usePasswordChange sends the revocation only while revokeApiTokens is set', async () => {
  const { api, requests } = signedInApi(noContent)
  const manager = usePasswordChange({ api })
  manager.currentPassword.value = 'old secret'
  manager.newPassword.value = 'new secret'
  manager.confirmPassword.value = 'new secret'
  manager.revokeApiTokens.value = true

  assert.equal((await manager.submit()).status, 'applied')

  assert.equal(requests[0].body.revoke_api_tokens, true)
  assert.equal(manager.revokeApiTokens.value, false)
})

// What the application needs for its toast and to reload its token list;
// the switch itself is cleared with the fields by then.
for (const [setup, props, flip, revoked] of [
  ['the switch left off', { offerTokenRevocation: true }, false, false],
  ['the switch turned on', { offerTokenRevocation: true }, true, true],
  ['no switch offered', {}, false, false],
  ['a backend that revokes them on every change (revokesTokens)', { revokesTokens: true }, false, true],
]) {
  test(`the changed event says whether API tokens were revoked: ${setup}`, async () => {
    const { changes, manager } = renderButton(noContent, props)
    const modal = await openDialog()
    await fill(modal)
    if (flip) {
      revokeSwitch(modal).click()
      await settle()
    }

    await submit(modal)

    assert.deepEqual(changes, [{ revokedApiTokens: revoked }])
    assert.equal(manager.revokeApiTokens.value, false, 'the switch is cleared with the fields')
  })
}

test('usePasswordChange reports with the applied result whether it asked for the tokens to be revoked', async () => {
  for (const asked of [true, false]) {
    const { api } = signedInApi(noContent)
    const manager = usePasswordChange({ api })
    manager.currentPassword.value = 'old secret'
    manager.newPassword.value = 'new secret'
    manager.confirmPassword.value = 'new secret'
    manager.revokeApiTokens.value = asked

    assert.deepEqual(await manager.submit(), { status: 'applied', revokedApiTokens: asked })
  }
})
