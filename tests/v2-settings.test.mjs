// The v2 settings layer as a user meets it: a section is a card named by its
// heading with its rows and footer; a row's name labels its control; the
// account card shows who is signed in; the token panel creates a token
// (validating first), reveals it once, copies it with a toast, and revokes
// it after asking (a missing name or password said on submit, under its field); the empty list is one row; the unavailable state offers
// a retry; the invite panel generates, copies with a toast and revokes; the
// password button validates and submits.
import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { withClipboard } from './support/clipboard.mjs'
import { accessibleName, button, closeDom, loadModule, mount, settle, type } from './support/dom.mjs'

const { h } = await import('vue')
const v2 = await loadModule('/dist/v2.js')
const {
  AccountSettingsCard, InviteSettingsPanel, PasswordChangeButton, SettingsRow, SettingsSection, TokenList, TokenSettingsPanel,
  Toggle, clearToasts, toasts, useInviteManager, usePasswordChange, useTokenManager,
} = v2
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  clearToasts()
  await settle()
})

const text = selector => document.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim()
const openDialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined
const toastTexts = () => toasts.map(toast => toast.text)
// A Modal that stays mounted closes its <dialog> once its 220ms leave is over.
const leave = async () => {
  await new Promise(resolve => setTimeout(resolve, 300))
  await settle()
}
// A row's ⋮ menu opened, its rows returned; `[]` without a menu.
async function openRowMenu(selector) {
  const row = document.querySelector(selector)
  assert.ok(row, `no row ${selector}`)
  const trigger = row.querySelector('.ik-action-menu__trigger')
  if (!trigger) return []
  trigger.click()
  await settle()
  return [...row.querySelectorAll('[role="menuitem"]')]
}
async function choose(items, label) {
  const item = items.find(candidate => candidate.textContent.trim() === label)
  assert.ok(item, `no menu item ${label} in ${items.map(i => i.textContent.trim()).join(', ')}`)
  item.click()
  await settle()
}

test('a SettingsSection is a card named by its heading, its rows on the card and its footer under them', async () => {
  mounted = mount({
    render: () => h(SettingsSection, { title: 'Preferences', description: 'Display and scheduling.', busy: true }, {
      default: () => [
        h(SettingsRow, { label: 'Week starts on', description: 'Used by calendars.', controlId: 'week' }, () => h('select', { id: 'week' }, [h('option', 'Monday')])),
        h(SettingsRow, { label: 'Sync diagnostics', controlId: 'sync' }, () => h(Toggle, { id: 'sync' })),
      ],
      footer: () => h('button', { type: 'button' }, 'Save'),
    }),
  })
  await settle()
  const section = document.querySelector('section.ik-card')
  assert.ok(section, 'a card section')
  assert.equal(section.getAttribute('aria-busy'), 'true')
  assert.equal(accessibleName(section), 'Preferences', 'named by its heading')
  assert.equal(text('.ik-card__description'), 'Display and scheduling.')
  const rows = document.querySelectorAll('.ik-card__rows > .ik-row')
  assert.equal(rows.length, 2, 'the rows are the card\'s rows')
  assert.equal(document.querySelectorAll('.ik-row button.ik-row__main').length, 0, 'a settings row is not a button')
  assert.equal(accessibleName(document.querySelector('#week')), 'Week starts on', 'the row\'s name labels its control')
  assert.equal(accessibleName(document.querySelector('#sync')), 'Sync diagnostics')
  assert.ok(document.querySelector('.ik-settings-section__footer button'), 'the footer holds the Save')
})

test('a padded SettingsSection holds a form as content, and a stacked row puts its control under the copy', async () => {
  mounted = mount({
    render: () => [
      h(SettingsSection, { title: 'Currency', padded: true }, () => h('input', { id: 'currency' })),
      h(SettingsSection, { title: 'Connection' }, () => h(SettingsRow, { label: 'Base URL', layout: 'stacked' }, () => h('input', { id: 'url' }))),
    ],
  })
  await settle()
  assert.ok(document.querySelector('.ik-card__content > #currency'), 'the form is the card\'s content, not a row')
  const stacked = document.querySelector('.ik-settings-row--stacked')
  assert.ok(stacked.querySelector('.ik-row__content #url'), 'the stacked control is in the row\'s content')
  assert.equal(stacked.querySelector('.ik-row__trailing'), null, 'nothing at the trailing end')
})

test('a SettingsRow shows a conditional control once it is there and drops its box once it is gone, inline and stacked', async () => {
  const { ref: makeRef, nextTick } = await import('vue')
  const can = makeRef(false)
  mounted = mount({
    render: () => [
      h(SettingsRow, { id: 'inline', label: 'Export' }, { control: can.value ? () => h('button', { id: 'export' }, 'Export') : undefined }),
      h(SettingsRow, { id: 'stacked', label: 'URL', layout: 'stacked' }, { default: can.value ? () => h('input', { id: 'url' }) : undefined }),
    ],
  })
  await settle()
  assert.equal(document.querySelector('#inline .ik-settings-row__control'), null, 'no box without a control')
  assert.equal(document.querySelector('#stacked .ik-settings-row__control'), null)
  can.value = true
  await nextTick()
  await settle()
  assert.ok(document.querySelector('#inline .ik-row__trailing #export'), 'the control that appeared is shown at the end')
  assert.ok(document.querySelector('#stacked .ik-row__content #url'), 'and under the copy when stacked')
  can.value = false
  await nextTick()
  await settle()
  assert.equal(document.querySelector('#inline .ik-settings-row__control'), null, 'the box goes with the control')
  assert.equal(document.querySelector('#stacked .ik-settings-row__control'), null)
})

test('the AccountSettingsCard shows who is signed in, the initials where there is no picture, and the actions', async () => {
  mounted = mount({
    render: () => h(AccountSettingsCard, { username: 'Asuka Langley', secondary: 'asuka@example.test' }, {
      meta: () => 'member since 2024',
      actions: () => h('button', { type: 'button' }, 'Sign out'),
    }),
  })
  await settle()
  const card = document.querySelector('.ik-account')
  assert.equal(card.getAttribute('aria-label'), 'Account')
  assert.equal(text('.ik-account__caption'), 'Signed in as')
  assert.equal(text('.ik-account__username'), 'Asuka Langley')
  assert.equal(text('.ik-account__secondary'), 'asuka@example.test')
  assert.equal(text('.ik-avatar__initials'), 'AL')
  assert.equal(text('.ik-account__meta'), 'member since 2024')
  assert.ok(button('Sign out', card))
})

const token = (id, name, status, extra = {}) => ({
  id, name, prefix: 'tok_', last4: String(id).padStart(4, '0'), created: null, last_used: null, status, ...extra,
})

/** The token panel over a fake server; `revoke` deletes there as backend kit's DELETE does. */
async function renderTokenPanel(stored, props = {}, { fail = false } = {}) {
  const server = { tokens: [...stored], deleted: [], payloads: [] }
  const manager = useTokenManager({
    list: async () => {
      if (fail) throw new Error('The token service is down.')
      return server.tokens
    },
    create: async (payload) => {
      server.payloads.push(payload)
      const item = token(`t${server.payloads.length}`, payload.name, 'active')
      server.tokens = [item, ...server.tokens]
      return { item, reveal: { token: 'tok_secret_0001', meta: { name: payload.name, expires: payload.expiresIn } } }
    },
    revoke: async (target) => {
      server.deleted.push(target.id)
      server.tokens = server.tokens.filter(item => item.id !== target.id)
    },
  })
  await manager.load()
  mounted = mount(TokenSettingsPanel, { manager, ...props })
  await settle()
  return { server, manager }
}

test('an empty token list is one row that says so; the loaded list is a row per token with its status', async () => {
  const { server, manager } = await renderTokenPanel([])
  assert.equal(text('.ik-card__title'), 'API tokens')
  assert.equal(text('.ik-card__empty'), 'No API tokens yet.')
  assert.ok(document.querySelector('button.ik-card__empty'), 'the empty row adds the first token')
  assert.equal(document.querySelector('.ik-card__hint'), null, 'no count without tokens')

  server.tokens = [token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')]
  await manager.load()
  await settle()
  assert.equal(document.querySelectorAll('.ik-token-row').length, 2)
  assert.equal(text('.ik-card__hint'), '1 active')
  assert.equal(text('[data-token-id="1"] .ik-credential-row__name'), 'deploy bot')
  assert.equal(text('[data-token-id="1"] .ik-chip'), 'active')
  assert.equal(text('[data-token-id="2"] .ik-chip'), 'expired')
  assert.match(text('[data-token-id="1"] .ik-credential-row__meta'), /last used never · created never/)
})

test('creating a token: the dialog validates, the token is revealed once and copied with a toast, and the reveal is gone after Done', async () => {
  const { server, manager } = await renderTokenPanel([], { requireCurrentPassword: true })
  button('Create token').click()
  await settle()
  const dialog = openDialog()
  assert.ok(dialog, 'the create dialog opened')
  const submit = button('Create token', dialog)
  assert.equal(submit.disabled, false, 'Create is never disabled for what is missing: it says so on submit')

  type(dialog.querySelector('input[name="token-name"]'), 'cli')
  await settle()
  submit.click()
  await settle()
  assert.deepEqual(server.payloads, [], 'the password is required too')
  assert.deepEqual(fieldErrors(dialog), ['Enter your current password'])
  type(dialog.querySelector('input[name="current-password"]'), 'correct horse')
  await settle()
  submit.click()
  await settle()
  assert.deepEqual(server.payloads, [{ name: 'cli', expiresIn: '90d', currentPassword: 'correct horse' }])

  const reveal = openDialog()
  assert.ok(reveal, 'the reveal dialog opened')
  assert.equal(reveal.querySelector('[data-token]').textContent, 'tok_secret_0001')
  assert.equal(reveal.querySelector('input'), null, 'the create form is gone')
  const written = await withClipboard(async () => {
    button('Copy', reveal).click()
    await settle()
  })
  assert.deepEqual(written, ['tok_secret_0001'])
  assert.deepEqual(toastTexts(), ['Token copied'])

  button('I’ve saved it — done', reveal).click()
  await settle()
  assert.equal(openDialog(), undefined)
  assert.equal(manager.reveal.value, null, 'the show-once token is cleared')
  assert.equal(document.querySelectorAll('.ik-token-row').length, 1, 'the new token is in the list')
})

// A field's error under it, as the kit's Field draws it (role=alert).
const fieldErrors = scope => [...scope.querySelectorAll('.ik-field__error')].map(e => {
  assert.equal(e.getAttribute('role'), 'alert')
  return e.textContent.trim()
})

test('creating a token with no name: Create sends nothing, says "Enter a name" under Name and puts the focus there; typing clears it; a name sends it', async () => {
  const { server } = await renderTokenPanel([])
  button('Create token').click()
  await settle()
  const dialog = openDialog()
  const name = dialog.querySelector('input[name="token-name"]')
  const submit = button('Create token', dialog)
  assert.equal(submit.disabled, false, 'not disabled for an empty name')

  for (const typed of ['', '   ']) {
    type(name, typed)
    await settle()
    document.activeElement?.blur?.()
    submit.click()
    await settle()
    assert.deepEqual(server.payloads, [], `nothing created for ${JSON.stringify(typed)}`)
    assert.ok(openDialog(), 'the dialog stays')
    assert.deepEqual(fieldErrors(dialog), ['Enter a name'])
    assert.equal(name.getAttribute('aria-invalid'), 'true')
    assert.equal(document.activeElement, name, 'focus on the name')
  }

  type(name, 'c')
  await settle()
  assert.deepEqual(fieldErrors(dialog), [], 'typing clears the error')
  assert.equal(name.getAttribute('aria-invalid'), null)

  type(name, 'cli')
  await settle()
  submit.click()
  await settle()
  assert.deepEqual(server.payloads, [{ name: 'cli', expiresIn: '90d' }])
})

test('with the current password asked for, an empty form says both, in form order, and the focus goes to the first: the name; then the password alone', async () => {
  const { server } = await renderTokenPanel([], { requireCurrentPassword: true })
  button('Create token').click()
  await settle()
  const dialog = openDialog()
  const name = dialog.querySelector('input[name="token-name"]')
  const password = dialog.querySelector('input[name="current-password"]')
  button('Create token', dialog).click()
  await settle()
  assert.deepEqual(server.payloads, [])
  assert.deepEqual(fieldErrors(dialog), ['Enter a name', 'Enter your current password'])
  assert.equal(document.activeElement, name)

  type(name, 'cli')
  await settle()
  button('Create token', dialog).click()
  await settle()
  assert.deepEqual(fieldErrors(dialog), ['Enter your current password'])
  assert.equal(password.getAttribute('aria-invalid'), 'true')
  assert.equal(document.activeElement, password)
  assert.deepEqual(server.payloads, [])
})

test('a refused clipboard says so as an error toast instead of a false "copied"', async () => {
  await renderTokenPanel([])
  button('Create token').click()
  await settle()
  type(openDialog().querySelector('input[name="token-name"]'), 'cli')
  await settle()
  button('Create token', openDialog()).click()
  await settle()
  await withClipboard(async () => {
    button('Copy', openDialog()).click()
    await settle()
  }, { refuse: true })
  assert.deepEqual(toasts.map(toast => toast.tone), ['error'])
})

test('revoking asks first with the word to type, and the row is gone once confirmed; an expired token is deleted with its own word', async () => {
  const { server } = await renderTokenPanel([token(1, 'deploy bot', 'active'), token(2, 'old script', 'expired')])

  let items = await openRowMenu('[data-token-id="1"]')
  assert.deepEqual(items.map(i => i.textContent.trim()), ['Revoke'])
  await choose(items, 'Revoke')
  let dialog = openDialog()
  assert.match(dialog.textContent, /Revoke token\?/)
  assert.match(dialog.textContent, /will stop working immediately/)
  const revoke = button('Revoke token', dialog)
  assert.equal(revoke.disabled, true, 'asks for the word first')
  type(dialog.querySelector('input[name="confirm-word"]'), 'delete')
  await settle()
  assert.equal(revoke.disabled, true, 'the wrong word')
  type(dialog.querySelector('input[name="confirm-word"]'), 'Revoke')
  await settle()
  assert.equal(revoke.disabled, false, 'the word, in any case')
  revoke.click()
  await settle()
  assert.deepEqual(server.deleted, [1])
  assert.equal(openDialog(), undefined)
  assert.equal(document.querySelector('[data-token-id="1"]'), null, 'the row is gone')

  items = await openRowMenu('[data-token-id="2"]')
  assert.deepEqual(items.map(i => i.textContent.trim()), ['Delete'])
  await choose(items, 'Delete')
  dialog = openDialog()
  assert.match(dialog.textContent, /Delete token\?/)
  assert.match(dialog.textContent, /has expired and no longer works/)
  type(dialog.querySelector('input[name="confirm-word"]'), 'delete')
  await settle()
  button('Delete token', dialog).click()
  await settle()
  assert.deepEqual(server.deleted, [1, 2])
  assert.equal(document.querySelectorAll('.ik-token-row').length, 0)
})

test('without canRevoke no row has a menu; without canCreate the empty row only says so', async () => {
  await renderTokenPanel([token(1, 'deploy bot', 'active')], { canRevoke: false, canCreate: false })
  assert.deepEqual(await openRowMenu('[data-token-id="1"]'), [])
  assert.equal(button('Create token'), undefined)
  mounted.unmount()
  await renderTokenPanel([], { canCreate: false })
  assert.equal(document.querySelector('button.ik-card__empty'), null, 'not a button')
  assert.equal(text('p.ik-card__empty'), 'No API tokens yet.')
})

test('a list that could not load and is empty is the unavailable card with Try again; one that could not reload keeps its rows and shows the notice', async () => {
  const { server, manager } = await renderTokenPanel([], {}, { fail: true })
  assert.equal(text('.ik-empty-state__title'), 'Couldn’t load API tokens')
  assert.equal(text('.ik-empty-state__description'), 'The token service is down.')
  assert.ok(button('Try again'), 'the retry')
  assert.equal(document.querySelector('.ik-notice'), null, 'no notice over an unavailable card')

  // The list loaded once, then the reload fails: the rows stay, the notice says so.
  mounted.unmount()
  const stored = [token(1, 'deploy bot', 'active')]
  let fail = false
  const flaky = useTokenManager({
    list: async () => { if (fail) throw new Error('Timed out.'); return stored },
    create: async () => { throw new Error('unused') },
    revoke: async () => {},
  })
  await flaky.load()
  mounted = mount(TokenSettingsPanel, { manager: flaky })
  await settle()
  fail = true
  await flaky.load()
  await settle()
  assert.equal(document.querySelectorAll('.ik-token-row').length, 1, 'the rows stay')
  const notice = document.querySelector('.ik-notice')
  assert.ok(notice, 'the notice')
  assert.match(notice.textContent, /Timed out\./)
  assert.ok(button('Retry', notice))
  void server
  void manager
})

test('a TokenList row carries the application\'s own actions and its extra line', async () => {
  const picked = []
  mounted = mount({
    render: () => h(TokenList, {
      tokens: [token(1, 'deploy bot', 'active')],
      rowActions: () => [{ key: 'narrow', label: 'Restrict' }],
      onRowAction: (key, item) => picked.push([key, item.id]),
    }, { extraColumn: ({ token: item }) => h('span', { class: 'scope' }, `${item.name}: all`) }),
  })
  await settle()
  assert.equal(text('[data-token-id="1"] .scope'), 'deploy bot: all')
  const items = await openRowMenu('[data-token-id="1"]')
  assert.deepEqual(items.map(i => i.textContent.trim()), ['Restrict', 'Revoke'])
  await choose(items, 'Restrict')
  assert.deepEqual(picked, [['narrow', 1]])
})

const invite = (code, note, status, extra = {}) => ({ code, note, status, created: null, expires: null, ...extra })

async function renderInvitePanel(stored, props = {}) {
  const server = { invites: [...stored], revoked: [], payloads: [] }
  const manager = useInviteManager({
    list: async () => server.invites,
    create: async (payload) => {
      server.payloads.push(payload)
      const item = invite(`INV-${server.payloads.length}`, payload.note, 'unused')
      server.invites = [item, ...server.invites]
      return { item, reveal: { code: item.code, meta: { note: payload.note, expiresIn: payload.expiresIn } } }
    },
    revoke: async (target) => {
      server.revoked.push(target.code)
      server.invites = server.invites.map(item => (item.code === target.code ? { ...item, status: 'revoked' } : item))
    },
  })
  await manager.load()
  const events = { codes: [], links: [] }
  mounted = mount(InviteSettingsPanel, {
    manager, baseUrl: 'https://app.example.test/', 'onCopy-code': code => events.codes.push(code), 'onCopy-link': url => events.links.push(url), ...props,
  })
  await settle()
  return { server, manager, events }
}

test('with the instance\'s invite settings, New invite follows can_create and the admin\'s default within the maximum', async () => {
  await renderInvitePanel([], { inviteSettings: { can_create: false, default_expires_in: '7d', max_expires_in: '30d' } })
  assert.equal([...document.querySelectorAll('button')].some(one => one.textContent.trim() === 'New invite'), false)
  mounted.unmount()
  mounted = undefined
  await settle()

  const { server } = await renderInvitePanel([], {
    inviteSettings: { can_create: true, default_expires_in: '14d', max_expires_in: '30d' },
    presetExpiries: [['1d', '1 day'], ['7d', '7 days'], ['30d', '30 days'], ['1y', '1 year']],
  })
  button('New invite').click()
  await settle()
  const dialog = openDialog()
  const options = [...dialog.querySelectorAll('[role="radio"]')]
  assert.deepEqual(options.map(one => one.textContent.trim()), ['1 day', '7 days', '14 days', '30 days'])
  assert.equal(options.find(one => one.getAttribute('aria-checked') === 'true')?.textContent.trim(), '14 days')
  button('Generate invite', dialog).click()
  await settle()
  assert.deepEqual(server.payloads, [{ note: '', expiresIn: '14d' }])
})

test('an invite is generated and revealed with its share link; copying the code and the link writes the clipboard, toasts and emits', async () => {
  const { server, events } = await renderInvitePanel([])
  assert.equal(text('.ik-card__empty'), 'No invites yet.')
  button('New invite').click()
  await settle()
  const dialog = openDialog()
  type(dialog.querySelector('input[name="invite-note"]'), 'rei')
  await settle()
  button('Generate invite', dialog).click()
  await settle()
  assert.deepEqual(server.payloads, [{ note: 'rei', expiresIn: '7d' }])

  const reveal = openDialog()
  assert.equal(reveal.querySelector('[data-invite-code]').textContent, 'INV-1')
  assert.equal(reveal.querySelector('[data-invite-link]').textContent, 'https://app.example.test/register?invite=INV-1')
  assert.match(text('.ik-modal__subtitle'), /for rei · expires in 7 days/)
  const written = await withClipboard(async () => {
    button('Copy', reveal).click()
    await settle()
    button('Copy link', reveal).click()
    await settle()
  })
  assert.deepEqual(written, ['INV-1', 'https://app.example.test/register?invite=INV-1'])
  assert.deepEqual(toastTexts(), ['Invite code copied', 'Invite link copied'])
  button('Done', reveal).click()
  await settle()
  assert.equal(openDialog(), undefined)

  // The row's menu copies too, and the panel re-emits for the application.
  clearToasts()
  const items = await openRowMenu('[data-invite-code="INV-1"]')
  assert.deepEqual(items.map(i => i.textContent.trim()), ['Copy code', 'Copy share link', 'Revoke'])
  const fromRow = await withClipboard(async () => { await choose(items, 'Copy code') })
  assert.deepEqual(fromRow, ['INV-1'])
  assert.deepEqual(toastTexts(), ['Invite code copied'])
  assert.deepEqual(events.codes, ['INV-1'])
})

test('revoking an invite asks first and marks the row revoked; a redeemed invite offers only the copy', async () => {
  const { server } = await renderInvitePanel([
    invite('INV-A', 'rei', 'unused', { expires: '2099-01-01' }),
    invite('INV-B', '', 'redeemed', { redeemed_as: 'misaka' }),
  ])
  assert.equal(text('.ik-card__hint'), '2')
  assert.equal(text('[data-invite-code="INV-B"] .ik-credential-row__name'), 'unassigned')
  assert.equal(text('[data-invite-code="INV-B"] .ik-invite-row__redeemed'), '→ misaka')
  assert.deepEqual((await openRowMenu('[data-invite-code="INV-B"]')).map(i => i.textContent.trim()), ['Copy code'])
  document.body.click()
  await settle()

  const items = await openRowMenu('[data-invite-code="INV-A"]')
  await choose(items, 'Revoke')
  const dialog = openDialog()
  assert.match(dialog.textContent, /Revoke invite\?/)
  assert.match(dialog.textContent, /INV-A/)
  button('Revoke invite', dialog).click()
  await settle()
  assert.deepEqual(server.revoked, ['INV-A'])
  assert.equal(openDialog(), undefined)
  assert.equal(text('[data-invite-code="INV-A"] .ik-chip'), 'revoked')
})

/** The password button over a fake `POST /auth/password`. */
function renderPasswordButton(answer, props = {}) {
  const posts = []
  const changes = []
  const api = {
    post: async (path, body, options) => {
      posts.push({ path, body, options })
      const result = answer(body)
      if (result instanceof Error) throw result
      return result
    },
  }
  const manager = usePasswordChange({ api })
  mounted = mount({ render: () => h(PasswordChangeButton, { manager, username: 'asuka', onChanged: change => changes.push(change), ...props }) })
  return { posts, changes, manager }
}

test('the password dialog submits only when the fields are filled and match; a mismatch is the confirm field\'s error; success closes it and says what it did', async () => {
  const { posts, changes } = renderPasswordButton(() => ({}), { offerTokenRevocation: true })
  await settle()
  button('Change password').click()
  await settle()
  const dialog = openDialog()
  assert.ok(dialog, 'the dialog opened')
  const submit = button('Change password', dialog)
  assert.equal(submit.disabled, true)
  type(dialog.querySelector('input[name="current-password"]'), 'old')
  type(dialog.querySelector('input[name="new-password"]'), 'new-one')
  type(dialog.querySelector('input[name="confirm-password"]'), 'new-two')
  await settle()
  assert.equal(submit.disabled, true, 'a mismatch cannot be sent')
  assert.equal(text('.ik-field__error'), 'The new passwords do not match.')
  type(dialog.querySelector('input[name="confirm-password"]'), 'new-one')
  await settle()
  assert.equal(document.querySelector('.ik-field__error'), null)
  assert.equal(submit.disabled, false)
  const revoke = dialog.querySelector('input[role="switch"]')
  assert.equal(accessibleName(revoke), 'Also revoke all API tokens')
  revoke.click()
  await settle()
  submit.click()
  await settle()
  assert.deepEqual(posts, [{ path: '/auth/password', body: { current_password: 'old', new_password: 'new-one', revoke_api_tokens: true }, options: { workspace: false } }])
  assert.deepEqual(changes, [{ revokedApiTokens: true }])
  await leave()
  assert.equal(openDialog(), undefined, 'closed on success')
})

test('each password in the dialog has a show-password toggle named after its field; pressed, it shows what was typed; a reopened dialog hides it again', async () => {
  renderPasswordButton(() => ({}))
  await settle()
  button('Change password').click()
  await settle()
  let dialog = openDialog()
  const toggles = [...dialog.querySelectorAll('button[aria-pressed]')]
  assert.deepEqual(toggles.map(toggle => accessibleName(toggle)), ['Show Current password', 'Show New password', 'Show Confirm new password'])
  assert.deepEqual(toggles.map(toggle => toggle.getAttribute('aria-pressed')), ['false', 'false', 'false'])
  const current = () => openDialog().querySelector('input[name="current-password"]')
  type(current(), 'old secret')
  assert.equal(current().type, 'password')
  toggles[0].click()
  await settle()
  assert.equal(current().type, 'text', 'shown')
  assert.equal(toggles[0].getAttribute('aria-pressed'), 'true')
  assert.equal(current().value, 'old secret', 'what was typed stays')
  assert.equal(openDialog().querySelector('input[name="new-password"]').type, 'password', 'the others stay hidden')
  toggles[0].click()
  await settle()
  assert.equal(current().type, 'password', 'hidden again')
  toggles[0].click()
  await settle()
  button('Cancel', openDialog()).click()
  await leave()
  button('Change password').click()
  await settle()
  dialog = openDialog()
  assert.equal(current().type, 'password', 'reopened: hidden')
  assert.equal(dialog.querySelector('button[aria-pressed]').getAttribute('aria-pressed'), 'false')
})

test('a refused password change stays open with the server\'s words, and a reopened dialog starts empty', async () => {
  const { manager } = renderPasswordButton(() => Object.assign(new Error('Current password is wrong.'), {}))
  await settle()
  button('Change password').click()
  await settle()
  let dialog = openDialog()
  type(dialog.querySelector('input[name="current-password"]'), 'old')
  type(dialog.querySelector('input[name="new-password"]'), 'new-one')
  type(dialog.querySelector('input[name="confirm-password"]'), 'new-one')
  await settle()
  button('Change password', dialog).click()
  await settle()
  assert.ok(openDialog(), 'still open')
  assert.match(text('.ik-notice--error'), /Current password is wrong\./)
  assert.equal(dialog.querySelector('input[name="new-password"]').value, 'new-one', 'what was typed stays')

  button('Cancel', dialog).click()
  await leave()
  assert.equal(openDialog(), undefined)
  assert.equal(manager.currentPassword.value, '', 'forgotten on cancel')
  assert.equal(manager.error.value, null)
  button('Change password').click()
  await settle()
  dialog = openDialog()
  assert.equal(dialog.querySelector('.ik-notice'), null, 'the refusal is gone')
  assert.equal(dialog.querySelector('input[name="new-password"]').value, '')
})

test('the dialog\'s default description names what happens to API tokens', async () => {
  renderPasswordButton(() => ({}), { revokesTokens: true })
  await settle()
  button('Change password').click()
  await settle()
  assert.equal(text('.ik-password-change__description'), 'Other devices will be signed out and every API token will be revoked.')
  assert.equal(openDialog().querySelector('input[role="switch"]'), null, 'no switch when every change revokes them')
})


test('the token panel gives each row its #extraColumn line: the workspace the token acts in', async () => {
  const { createApp } = await import('vue')
  const manager = useTokenManager({
    list: async () => [
      { ...token(1, 'deploy bot', 'active'), workspace_id: 'home' },
      { ...token(2, 'old script', 'expired'), workspace_id: 'office' },
    ],
    create: async () => { throw new Error('not used') },
    revoke: async () => undefined,
  })
  await manager.load()
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp({
    render: () => h(TokenSettingsPanel, { manager }, {
      extraColumn: ({ token: item }) => h('span', { class: 'acts-in' }, `acts in ${item.workspace_id}`),
    }),
  })
  app.mount(root)
  await settle()
  try {
    assert.equal(text('[data-token-id="1"] .acts-in'), 'acts in home')
    assert.equal(text('[data-token-id="2"] .acts-in'), 'acts in office')
  } finally {
    app.unmount()
    root.remove()
  }
})
