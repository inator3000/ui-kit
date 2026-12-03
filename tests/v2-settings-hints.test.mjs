import assert from './support/assert.mjs'
import test, { after, afterEach } from 'node:test'
import { closeDom, loadModule, mount, settle } from './support/dom.mjs'

// A settings row's line under its name tells what the name and the control
// do not: what a field takes, what a change does, who sees it. A row whose
// line would only say its name again has none. A line that follows the
// control's state stays one line whichever state it is in, so the row does
// not change height when the control moves.
const { NotificationPreferences, SettingsGeneralPage, avatarFileProblem, useAvatarUpload } = await loadModule('/dist/v2.js')
const { h } = await import('vue')
after(closeDom)

let mounted
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

const row = label => [...document.querySelectorAll('.ik-settings-row')]
  .find(one => one.querySelector('.ik-settings-row__label')?.textContent.trim() === label)
const line = label => row(label)?.querySelector('.ik-settings-row__description')?.textContent.trim() ?? null

const transport = { get: async () => ({}), post: async () => ({}), put: async () => ({}), delete: async () => ({}) }

test('General: Name has no line under it; Picture says which files it takes and how large, the limits an upload is refused on', async () => {
  mounted = mount({
    render: () => h(SettingsGeneralPage, {
      workspace: { id: 'w1', name: 'Home Lab' },
      rename: async () => undefined,
      avatar: useAvatarUpload({ api: transport, path: '/workspaces/w1/avatar' }),
    }),
  })
  await settle()
  assert.ok(row('Name'), 'the Name row')
  assert.equal(line('Name'), null)
  const picture = line('Picture')
  // The refusals' own words: every type the picker refuses others for, and the size.
  const refusedType = avatarFileProblem({ type: 'image/gif', size: 1 })
  for (const type of ['JPEG', 'PNG', 'WebP', 'AVIF']) {
    assert.ok(refusedType.includes(type), `the refusal names ${type}`)
    assert.ok(picture.includes(type), `the line names ${type}: ${picture}`)
  }
  assert.ok(avatarFileProblem({ type: 'image/png', size: 11 * 1024 * 1024 }), 'a file over 10 MB is refused')
  assert.match(picture, /10 MB/)
  assert.match(picture, /crop/i, 'it says the picture is cropped')
})

test('Notifications: Quiet hours has the same line off and on, the one that says what it holds back', async () => {
  let state = {
    events: [{ key: 'maintenance.due', label: 'Maintenance due', description: '', channels: { inbox: true, push: true } }],
    channels: [{ key: 'inbox', label: 'In app', available: true }, { key: 'push', label: 'Push', available: true }],
    quiet_hours: { from: null, to: null, time_zone: 'Europe/Kyiv', active_until: null },
    ntfy: null,
  }
  const api = {
    async get() { return state },
    async post() { return {} },
    async put(_path, body) {
      // The server answers the zone it holds the window by (the account's
      // Preferences zone), whatever zone the page sent.
      state = { ...structuredClone(state), ...body }
      state.quiet_hours.time_zone = 'Europe/Kyiv'
      return state
    },
  }
  mounted = mount(NotificationPreferences, { api })
  await settle()
  const off = line('Quiet hours')
  const toggle = row('Quiet hours').querySelector('input[type="checkbox"]')
  toggle.click()
  await settle()
  assert.equal(state.quiet_hours.from, '22:00', 'quiet hours are on')
  const on = line('Quiet hours')
  assert.equal(on, off)
  assert.match(on, /in-app list is never held/)
})
