// Workspace avatars (v2): the picture on Settings → Workspace → General
// (upload to backend-kit's `/workspaces/<id>/avatar`, cropped in a rounded
// square; only for those who may change it), and the picture in place of
// the initial on the account block's workspace badge and the workspaces of
// its menu.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const v2 = await loadModule('/dist/v2.js')
const { WorkspaceAvatar, createAuthedImages, useAvatarUpload, workspaceAvatarPath } = v2
// The page and the block from source, with the avatars module they share.
const { default: SettingsGeneralPage } = await loadModule('/src/v2/components/SettingsGeneralPage.vue')
const { default: AppAccount } = await loadModule('/src/v2/components/AppAccount.vue')
const { default: AppMoreSheet } = await loadModule('/src/v2/components/AppMoreSheet.vue')
const { provideAccountAvatars: provideForSource } = await loadModule('/src/v2/avatars/avatars.ts')
const { defineComponent, h, ref } = await import('vue')
after(closeDom)

const PICTURE = '/api/workspaces/w1/avatar/abcdef0123456789'
const dialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined

let mounted
beforeEach(() => {
  let made = 0
  URL.createObjectURL = () => `blob:workspace-${made++}`
  URL.revokeObjectURL = () => {}
})
afterEach(async () => {
  mounted?.unmount()
  mounted = undefined
  await settle()
  document.body.innerHTML = ''
})

/** A transport double: records each request; `refuse` answers with an error. */
function api({ refuse = null } = {}) {
  const requests = []
  return {
    requests,
    request(path, options = {}) {
      const body = options.body
      const fields = body instanceof FormData ? Object.fromEntries([...body.entries()].map(([k, v]) => [k, typeof v === 'string' ? v : 'file'])) : undefined
      requests.push({ path, method: options.method ?? 'GET', workspace: options.workspace, fields, responseType: options.responseType })
      if (refuse) return Promise.reject(refuse)
      if (options.responseType === 'blob') return Promise.resolve(new Blob(['webp']))
      if (options.method === 'PUT') return Promise.resolve({ avatar: PICTURE })
      return Promise.resolve(undefined)
    },
  }
}

function withImages(images, render) {
  const Root = defineComponent({
    setup() {
      provideForSource(images)
      return () => render()
    },
  })
  mounted = mount(Root)
}

const photo = (type = 'image/jpeg', size = 2048) => new File([new Uint8Array(size)], 'logo.jpg', { type })

function choose(file) {
  const input = document.querySelector('input[type="file"]')
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new window.Event('change'))
}

async function loadCropImage(width, height) {
  const image = dialog()?.querySelector('img')
  assert.ok(image, 'the chosen file is shown')
  Object.defineProperty(image, 'naturalWidth', { value: width })
  Object.defineProperty(image, 'naturalHeight', { value: height })
  image.dispatchEvent(new window.Event('load'))
  await settle()
}

const pictureRow = () => [...document.querySelectorAll('.ik-settings-row')].find(row => row.querySelector('.ik-settings-row__label')?.textContent.trim() === 'Picture')

function general(transport, props = {}) {
  return () => h(SettingsGeneralPage, {
    workspace: { id: 'w1', name: 'Home Lab' },
    rename: async () => undefined,
    avatar: useAvatarUpload({ api: transport, path: workspaceAvatarPath('w1') }),
    ...props,
  })
}

test('the workspace route is the id under /workspaces, escaped', () => {
  assert.equal(workspaceAvatarPath('w1'), '/workspaces/w1/avatar')
  assert.equal(workspaceAvatarPath('a/b'), '/workspaces/a%2Fb/avatar')
  assert.equal(workspaceAvatarPath(7), '/workspaces/7/avatar')
})

test("General: a chosen file is cropped in a rounded square and sent to the workspace's route; the new picture is reported", async () => {
  const transport = api()
  const changed = []
  withImages(createAuthedImages(transport), general(transport, { avatarUrl: null, onAvatarChanged: url => changed.push(url) }))
  await settle()
  const row = pictureRow()
  assert.ok(row, 'a Picture row')
  const shown = row.querySelector('.ik-avatar')
  assert.ok(shown.classList.contains('ik-avatar--rounded'), 'a workspace is a rounded square')
  assert.equal(shown.querySelector('.ik-avatar__initials').textContent, 'HL', 'its initials without a picture')
  assert.equal(button('Remove'), undefined)
  button('Upload picture').click()
  choose(photo())
  await settle()
  await loadCropImage(300, 200)
  assert.ok(dialog().querySelector('.ik-avatar-crop--workspace'), 'the crop is a workspace picture')
  assert.equal(dialog().querySelector('.ik-avatar-crop--user'), null)
  button('Save picture', dialog()).click()
  await settle()
  const sent = transport.requests.find(r => r.method === 'PUT')
  assert.deepEqual([sent.path, sent.workspace, sent.fields.file], ['/workspaces/w1/avatar', false, 'file'])
  assert.deepEqual(changed, [PICTURE])
})

/** Clicks Remove and answers the kit's question (the browser's confirm() with no ConfirmHost); returns what it asked. */
async function removeAnswering(answer) {
  const asked = []
  const real = window.confirm
  window.confirm = message => (asked.push(message), answer)
  try {
    button('Remove').click()
    await settle()
  } finally {
    window.confirm = real
  }
  return asked
}

test('General: with a picture it is shown, and Remove removes it from the workspace once confirmed', async () => {
  const transport = api()
  const changed = []
  withImages(createAuthedImages(transport), general(transport, { avatarUrl: PICTURE, onAvatarChanged: url => changed.push(url) }))
  await settle()
  assert.equal(pictureRow().querySelector('.ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true)
  assert.ok(transport.requests.some(r => r.path === '/workspaces/w1/avatar/abcdef0123456789' && r.responseType === 'blob'), 'loaded with the API credentials')
  const asked = await removeAnswering(true)
  assert.equal(asked.length, 1, 'asked once')
  assert.match(asked[0], /^Remove the workspace’s avatar\?/)
  assert.ok(transport.requests.some(r => r.method === 'DELETE' && r.path === '/workspaces/w1/avatar'))
  assert.deepEqual(changed, [null])
})

test("General: a file of another type or too large is refused under the buttons, nothing sent", async () => {
  const transport = api()
  withImages(null, general(transport))
  await settle()
  choose(photo('image/svg+xml'))
  await settle()
  assert.equal(dialog(), undefined)
  assert.match(document.querySelector('[role="alert"]').textContent, /JPEG, PNG, WebP or AVIF/)
  choose(photo('image/png', 11 * 1024 * 1024))
  await settle()
  assert.equal(dialog(), undefined)
  assert.match(document.querySelector('[role="alert"]').textContent, /larger than about 10 MB/)
  assert.equal(transport.requests.length, 0)
})

test("General: the server's refusal stays in the crop dialog and nothing is reported", async () => {
  const transport = api({ refuse: { status: 403, detail: { code: 'workspace_read_only', message: 'Workspace role does not permit this operation' } } })
  const changed = []
  withImages(null, general(transport, { onAvatarChanged: url => changed.push(url) }))
  await settle()
  choose(photo())
  await settle()
  await loadCropImage(300, 300)
  button('Save picture', dialog()).click()
  await settle()
  assert.ok(dialog(), 'still open')
  assert.ok(dialog().querySelector('.ik-inline-notice, [role="alert"]'), 'the refusal is said in the dialog')
  assert.deepEqual(changed, [])
})

test("General: a viewer sees the picture and why they can't change it, with no upload", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), general(transport, {
    avatarUrl: PICTURE,
    canChangeAvatar: false,
    reasons: { avatar: 'Only owners and editors can change it.' },
  }))
  await settle()
  const row = pictureRow()
  assert.ok(row.querySelector('.ik-avatar img'), 'the picture')
  assert.match(row.textContent, /Only owners and editors can change it\./)
  assert.equal(button('Upload picture'), undefined)
  assert.equal(button('Change'), undefined)
  assert.equal(button('Remove'), undefined)
  assert.equal(document.querySelector('input[type="file"]'), null)
})

test('General without `avatar` has no Picture row, as before', async () => {
  withImages(null, () => h(SettingsGeneralPage, { workspace: { id: 'w1', name: 'Home' }, rename: async () => undefined }))
  await settle()
  assert.equal(pictureRow(), undefined)
  assert.equal(button('Upload picture'), undefined)
})

test("WorkspaceAvatar: always a rounded square; the initials until its picture has loaded", async () => {
  const never = { request: () => new Promise(() => {}) }
  const Root = defineComponent({
    setup() {
      v2.provideAccountAvatars(createAuthedImages(never))
      return () => h(WorkspaceAvatar, { name: 'Home Lab', url: PICTURE })
    },
  })
  mounted = mount(Root)
  await settle()
  const avatar = document.querySelector('.ik-avatar')
  assert.ok(avatar.classList.contains('ik-avatar--rounded'))
  assert.equal(avatar.querySelector('img'), null)
  assert.equal(avatar.querySelector('.ik-avatar__initials').textContent, 'HL')
})

const WORKSPACES = [
  { id: 'w1', name: 'Home', avatar: PICTURE },
  { id: 'w2', name: 'Office', avatar: null },
]

test("the account block shows the workspace's picture on its badge; one without keeps its initial", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), () => h(AppAccount, { account: { name: 'jordan' }, workspaces: WORKSPACES, activeWorkspace: 'w1' }))
  await settle()
  const badge = document.querySelector('.ik-app-account__block .ik-app-account__badge')
  assert.equal(badge.querySelector('.ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true)
  assert.ok(badge.querySelector('.ik-avatar').classList.contains('ik-avatar--rounded'))
  mounted.unmount()
  withImages(createAuthedImages(transport), () => h(AppAccount, { account: { name: 'jordan' }, workspaces: WORKSPACES, activeWorkspace: 'w2' }))
  await settle()
  const plain = document.querySelector('.ik-app-account__block .ik-app-account__badge')
  assert.equal(plain.querySelector('.ik-avatar'), null)
  assert.equal(plain.textContent.trim(), 'O')
})

test("the account menu's workspaces each show their picture, or their initial", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), () => h(AppAccount, { account: { name: 'jordan' }, workspaces: WORKSPACES, activeWorkspace: 'w2' }))
  await settle()
  document.querySelector('.ik-app-account__block').click()
  await settle()
  const rows = [...document.querySelectorAll('.ik-app-account__menu [role^="menuitem"]')]
  const byName = Object.fromEntries(rows.map(row => [row.textContent.replace(/^[A-Z]/, '').trim(), row]))
  assert.equal(byName.Home?.querySelector('.ik-app-account__badge--row .ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true, Object.keys(byName).join(','))
  assert.equal(byName.Office?.querySelector('.ik-app-account__badge--row .ik-avatar'), null)
})


test("the phone's More sheet: each workspace row shows its picture, or its initial", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), () => h(AppMoreSheet, {
    overflow: [], workspaceNav: [], bottomNav: [], account: { name: 'jordan' },
    workspaces: WORKSPACES, activeWorkspace: 'w2', workspacesLabel: 'Workspaces', expanded: [], open: true,
  }))
  await settle()
  const rows = [...document.querySelectorAll('.ik-more__row--ws')]
  const byName = Object.fromEntries(rows.map(row => [row.querySelector('.ik-more__label').textContent.trim(), row]))
  assert.equal(byName.Home?.querySelector('.ik-more__badge .ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true, Object.keys(byName).join(','))
  assert.equal(byName.Office?.querySelector('.ik-more__badge .ik-avatar'), null)
  assert.equal(byName.Office?.querySelector('.ik-more__badge').textContent.trim(), 'O')
})

test('an upload whose path is a getter sends to the workspace in use when it is made, not when it was set up', async () => {
  const transport = api()
  const current = ref('w1')
  // The Settings dialog's holder sets the upload up once; the workspace changes under it.
  const upload = useAvatarUpload({ api: transport, path: () => workspaceAvatarPath(current.value) })
  withImages(null, () => h(SettingsGeneralPage, {
    workspace: { id: current.value, name: current.value === 'w1' ? 'Home' : 'Office' },
    rename: async () => undefined,
    avatar: upload,
    avatarUrl: `/api/workspaces/${current.value}/avatar/abcdef0123456789`,
  }))
  await settle()
  current.value = 'w2'
  await settle()
  await removeAnswering(true)
  assert.deepEqual(transport.requests.filter(r => r.method === 'DELETE').map(r => r.path), ['/workspaces/w2/avatar'])
})
