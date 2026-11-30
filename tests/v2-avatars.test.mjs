// Account avatars (v2): the upload state that talks to backend-kit's
// `/auth/avatar`, the crop the dialog sends, `AccountAvatar` loading a
// picture through the provided images, and the pictures on Settings →
// Account, the Members page and the account menu.
import assert from './support/assert.mjs'
import test, { after, afterEach, beforeEach } from 'node:test'
import { button, closeDom, loadModule, mount, settle } from './support/dom.mjs'

const v2 = await loadModule('/dist/v2.js')
const {
  AccountAvatar,
  SettingsAccountPage,
  SettingsMembersPage,
  SettingsUsersPage,
  avatarSquareToCrop,
  createAuthedImages,
  initialAvatarSquare,
  provideAccountAvatars,
  useAvatarUpload,
} = v2
// The account block is the scaffold's own part, not an export.
const { default: AppAccount } = await loadModule('/src/v2/components/AppAccount.vue')
// Its own module graph: the images are provided under its own key.
const { provideAccountAvatars: provideForSource, dragCorner } = await loadModule('/src/v2/avatars/avatars.ts')
const { defineComponent, h, reactive } = await import('vue')
after(closeDom)

const dialog = () => document.querySelector('dialog.ik-modal[open]') ?? undefined
// A Modal closes its <dialog> once its 220ms leave is over.
const leave = async () => {
  await new Promise(resolve => setTimeout(resolve, 300))
  await settle()
}

let mounted
beforeEach(() => {
  let made = 0
  URL.createObjectURL = () => `blob:avatar-${made++}`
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
      if (options.method === 'PUT') return Promise.resolve({ avatar: '/api/avatars/u1/abcdef0123456789' })
      return Promise.resolve(undefined)
    },
  }
}

const photo = (type = 'image/jpeg', size = 2048) => new File([new Uint8Array(size)], 'me.jpg', { type })

/** Mount `render()` under a root that provides `images` to its avatars. */
function withImages(images, render, provide = provideAccountAvatars) {
  const Root = defineComponent({
    setup() {
      provide(images)
      return () => render()
    },
  })
  mounted = mount(Root)
}

test('an upload is sent once as multipart with the crop, outside any workspace, and its URL reported', async () => {
  const transport = api()
  const changes = []
  const upload = useAvatarUpload({ api: transport, onChange: url => changes.push(url) })
  const url = await upload.upload(photo(), { x: 0.1, y: 0.2, w: 0.5, h: 0.75 })
  assert.equal(url, '/api/avatars/u1/abcdef0123456789')
  assert.deepEqual(transport.requests, [{
    path: '/auth/avatar',
    method: 'PUT',
    workspace: false,
    fields: { file: 'file', crop_x: '0.1', crop_y: '0.2', crop_w: '0.5', crop_h: '0.75' },
    responseType: undefined,
  }])
  assert.equal(await upload.remove(), true)
  assert.equal(transport.requests[1].method, 'DELETE')
  assert.deepEqual(changes, ['/api/avatars/u1/abcdef0123456789', null])
})

test('a file of another type or over 10 MB is refused before anything is sent', async () => {
  const transport = api()
  const upload = useAvatarUpload({ api: transport })
  assert.equal(await upload.upload(photo('image/gif'), { x: 0, y: 0, w: 1, h: 1 }), null)
  assert.match(upload.error.value, /JPEG, PNG, WebP or AVIF/)
  assert.equal(await upload.upload(photo('image/png', 10 * 1024 * 1024 + 1), { x: 0, y: 0, w: 1, h: 1 }), null)
  assert.match(upload.error.value, /10 MB/)
  // The backend's cap is on the whole request (the form's framing and crop
  // fields too): a file a few hundred bytes under 10 MiB would get a 413.
  assert.equal(await upload.upload(photo('image/png', 10 * 1024 * 1024 - 300), { x: 0, y: 0, w: 1, h: 1 }), null)
  assert.match(upload.error.value, /10 MB/)
  assert.equal(transport.requests.length, 0)
})

test('a corner dragged past the smallest square keeps the opposite corner where it was', () => {
  // 300 x 200, the square 160 at 70,20 (its SE corner at 230,180): the NW grip pulled in by 150,150.
  const square = dragCorner({ x: 70, y: 20, side: 160 }, 'nw', 150, 150, 300, 200)
  assert.equal(square.side, 32)
  assert.deepEqual([square.x + square.side, square.y + square.side], [230, 180])
  const grown = dragCorner({ x: 70, y: 20, side: 160 }, 'se', 100, 100, 300, 200)
  assert.deepEqual([grown.x, grown.y], [70, 20], 'the NW corner stays when the SE one grows')
})

test("the server's refusal becomes the error and no change is reported", async () => {
  const refusal = Object.assign(new Error('refused'), { status: 422, detail: { code: 'avatar.unsupported_type', message: 'The picture must be a JPEG, PNG, WebP or AVIF image' } })
  const changes = []
  const upload = useAvatarUpload({ api: api({ refuse: refusal }), onChange: url => changes.push(url), errorMessage: () => 'Refused by the server' })
  assert.equal(await upload.upload(photo(), { x: 0, y: 0, w: 1, h: 1 }), null)
  assert.equal(upload.error.value, 'Refused by the server')
  assert.equal(await upload.remove(), false)
  assert.deepEqual(changes, [])
})

test('the crop sent is square in pixels of the picture, whatever its shape', () => {
  for (const [width, height] of [[300, 200], [200, 300], [4032, 3024], [64, 64]]) {
    const crop = avatarSquareToCrop(initialAvatarSquare(width, height), width, height)
    assert.ok(Math.abs(crop.w * width - crop.h * height) < 1, `${width}x${height}`)
    assert.ok(crop.x >= 0 && crop.y >= 0 && crop.x + crop.w <= 1 && crop.y + crop.h <= 1)
  }
})

test('an avatar loads its picture through the provided images; without one the initials stand', async () => {
  const transport = api()
  const images = createAuthedImages(transport)
  const props = reactive({ url: '/api/avatars/u1/abcdef0123456789' })
  withImages(images, () => h(AccountAvatar, { name: 'Misaka Mikoto', url: props.url }))
  await settle()
  assert.equal(document.querySelector('.ik-avatar img')?.getAttribute('src'), 'blob:avatar-0')
  assert.deepEqual(transport.requests.map(r => [r.path, r.responseType]), [['/avatars/u1/abcdef0123456789', 'blob']])
  props.url = null
  await settle()
  assert.equal(document.querySelector('.ik-avatar img'), null)
  assert.equal(document.querySelector('.ik-avatar__initials').textContent, 'MM')
})

async function loadCropImage(width, height) {
  const image = dialog()?.querySelector('img')
  assert.ok(image, 'the chosen file is shown')
  Object.defineProperty(image, 'naturalWidth', { value: width })
  Object.defineProperty(image, 'naturalHeight', { value: height })
  image.dispatchEvent(new window.Event('load'))
  await settle()
}

function choose(file) {
  const input = document.querySelector('input[type="file"]')
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  input.dispatchEvent(new window.Event('change'))
}

test("a person's picture is round even where a rounded frame is asked", async () => {
  withImages(null, () => h(AccountAvatar, { name: 'Misaka Mikoto', shape: 'rounded' }))
  await settle()
  assert.ok(document.querySelector('.ik-avatar').classList.contains('ik-avatar--circle'))
  assert.equal(document.querySelector('.ik-avatar--rounded'), null)
})

test("Settings → Account: the user's picture beside the name is round", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), () => h(SettingsAccountPage, {
    user: { name: 'misaka' },
    avatar: useAvatarUpload({ api: transport }),
    avatarUrl: '/api/avatars/u1/abcdef0123456789',
  }))
  await settle()
  const avatars = [...document.querySelectorAll('.ik-avatar')]
  assert.ok(avatars.length >= 1)
  assert.ok(avatars.every(one => one.classList.contains('ik-avatar--circle')), avatars.map(one => one.className).join(' | '))
})

// The avatar is the button: its menu uploads or removes the picture.
const photoButton = () => document.querySelector('button[aria-label="Change photo"]')
const menuRows = () => [...document.querySelectorAll('.ik-action-menu [role="menuitem"]')]
const menuRow = label => menuRows().find(row => row.textContent.trim().startsWith(label))

async function openPhotoMenu() {
  photoButton().click()
  await settle()
  assert.equal(photoButton().getAttribute('aria-expanded'), 'true', 'the menu opened')
}

async function choosePhotoRow(label) {
  await openPhotoMenu()
  menuRow(label).click()
  await settle()
}

const keyEscape = () => document.activeElement?.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

const SSO_HINT = 'Synced from Authentik. Change it there, or upload your own.'

test('Settings → Account: the avatar opens a menu; Upload photo crops the chosen file and saves it; the new picture is reported', async () => {
  const transport = api()
  const changed = []
  const upload = useAvatarUpload({ api: transport })
  withImages(createAuthedImages(transport), () => h(SettingsAccountPage, {
    user: { name: 'misaka' },
    avatar: upload,
    avatarUrl: null,
    onAvatarChanged: url => changed.push(url),
  }))
  await settle()
  assert.equal(button('Change'), undefined, 'no separate Change button')
  assert.equal(button('Remove'), undefined, 'no separate Remove button')
  assert.ok(photoButton().querySelector('.ik-avatar'), 'the avatar is the button')
  assert.equal(photoButton().getAttribute('aria-haspopup'), 'menu')
  await openPhotoMenu()
  assert.deepEqual(menuRows().map(row => row.textContent.trim()), ['Upload photo'], 'no picture: nothing to remove')
  assert.equal(document.querySelector('input[type="file"]').getAttribute('accept'), 'image/jpeg,image/png,image/webp,image/avif')
  menuRow('Upload photo').click()
  await settle()
  choose(photo())
  await settle()
  await loadCropImage(300, 200)
  button('Save picture', dialog()).click()
  await settle()
  const sent = transport.requests.find(r => r.method === 'PUT')
  assert.ok(sent, 'saved')
  const side = Number(sent.fields.crop_w) * 300
  assert.ok(Math.abs(side - Number(sent.fields.crop_h) * 200) < 1, 'a square of the picture')
  assert.deepEqual(changed, ['/api/avatars/u1/abcdef0123456789'])
  await leave()
  assert.equal(dialog(), undefined, 'the dialog closed')
})

test('Settings → Account: Upload photo opens the file picker', async () => {
  withImages(null, () => h(SettingsAccountPage, { user: { name: 'misaka' }, avatar: useAvatarUpload({ api: api() }) }))
  await settle()
  let opened = 0
  document.querySelector('input[type="file"]').addEventListener('click', event => { opened++; event.preventDefault() })
  await choosePhotoRow('Upload photo')
  assert.equal(opened, 1)
})

test('Settings → Account: a file of another type is refused beside the avatar, no dialog', async () => {
  const transport = api()
  withImages(null, () => h(SettingsAccountPage, { user: { name: 'misaka', email: 'misaka@example.test' }, avatar: useAvatarUpload({ api: transport }) }))
  await settle()
  choose(photo('image/svg+xml'))
  await settle()
  assert.equal(dialog(), undefined)
  const alert = document.querySelector('.ik-settings-row [role="alert"]')
  assert.match(alert.textContent, /JPEG, PNG, WebP or AVIF/)
  assert.equal(transport.requests.length, 0)
})

/** Answers the browser's confirm() (the kit's question with no ConfirmHost mounted) with `answer`, recording what it asked. */
function answerConfirm(answer) {
  const asked = []
  const real = window.confirm
  window.confirm = message => (asked.push(message), answer)
  return { asked, restore: () => { window.confirm = real } }
}

function accountWithPicture(transport, changed, props = {}) {
  withImages(createAuthedImages(transport), () => h(SettingsAccountPage, {
    user: { name: 'misaka', email: 'misaka@example.test' },
    avatar: useAvatarUpload({ api: transport }),
    avatarUrl: '/api/avatars/u1/abcdef0123456789',
    onAvatarChanged: url => changed.push(url),
    ...props,
  }))
}

test('Settings → Account: with an uploaded picture, Remove photo asks "Remove your avatar?" before it removes it', async () => {
  const transport = api()
  const changed = []
  accountWithPicture(transport, changed, { avatarSource: 'upload' })
  await settle()
  assert.ok(document.querySelector('.ik-avatar img'), 'the picture')
  assert.doesNotMatch(document.querySelector('.ik-settings-row').textContent, /synced/i, 'no marker for an upload')
  await openPhotoMenu()
  assert.deepEqual(menuRows().map(row => row.textContent.trim()), ['Upload photo', 'Remove photo'])
  assert.equal(menuRow('Remove photo').disabled, false)
  const confirm = answerConfirm(true)
  try {
    menuRow('Remove photo').click()
    await settle()
  } finally {
    confirm.restore()
  }
  assert.equal(confirm.asked.length, 1, 'asked once')
  assert.match(confirm.asked[0], /^Remove your avatar\?/)
  assert.ok(transport.requests.some(r => r.method === 'DELETE' && r.path === '/auth/avatar'))
  assert.deepEqual(changed, [null])
})

test('Settings → Account: Remove photo answered with Cancel keeps the picture and sends nothing', async () => {
  const transport = api()
  const changed = []
  accountWithPicture(transport, changed)
  await settle()
  const confirm = answerConfirm(false)
  try {
    await choosePhotoRow('Remove photo')
  } finally {
    confirm.restore()
  }
  assert.equal(confirm.asked.length, 1)
  assert.equal(transport.requests.filter(r => r.method === 'DELETE').length, 0, 'no DELETE')
  assert.deepEqual(changed, [])
  await openPhotoMenu()
  assert.ok(menuRow('Remove photo'), 'Remove photo is still offered')
})

test('Settings → Account: a picture synced from single sign-on says so under the e-mail, and Remove photo is off with the reason', async () => {
  const transport = api()
  const changed = []
  accountWithPicture(transport, changed, { avatarSource: 'sso', avatarSsoLabel: 'Authentik' })
  await settle()
  const lines = [...document.querySelector('.ik-settings-row__description').children].map(line => line.textContent.trim())
  assert.deepEqual(lines, ['misaka@example.test', 'Photo synced from Authentik'])
  // A screen reader on the avatar's button hears where the picture came from.
  const describedBy = photoButton().getAttribute('aria-describedby')
  assert.equal(document.getElementById(describedBy)?.textContent.trim(), 'Photo synced from Authentik')
  await openPhotoMenu()
  const remove = menuRow('Remove photo')
  assert.ok(remove, 'Remove photo is shown, not hidden')
  assert.equal(remove.disabled, true)
  assert.ok(remove.textContent.includes(SSO_HINT), remove.textContent)
  assert.equal(menuRow('Upload photo').disabled, false, 'an upload still replaces it')
  const confirm = answerConfirm(true)
  try {
    remove.click()
    await settle()
  } finally {
    confirm.restore()
  }
  assert.equal(confirm.asked.length, 0)
  assert.equal(transport.requests.filter(r => r.method === 'DELETE').length, 0, 'nothing removed')
  assert.deepEqual(changed, [])
})

test("Settings → Account: the provider's name is its sign-in button's label; without one, single sign-on", async () => {
  accountWithPicture(api(), [], { avatarSource: 'sso', avatarSsoLabel: 'Company login' })
  await settle()
  assert.match(document.querySelector('.ik-settings-row__description').textContent, /Photo synced from Company login/)
  mounted.unmount()
  mounted = undefined
  accountWithPicture(api(), [], { avatarSource: 'sso', avatarSsoLabel: null })
  await settle()
  assert.match(document.querySelector('.ik-settings-row__description').textContent, /Photo synced from single sign-on/)
  await openPhotoMenu()
  assert.ok(menuRow('Remove photo').textContent.includes('Synced from single sign-on. Change it there, or upload your own.'))
})

test('Settings → Account: an upload over the synced picture drops the marker and Remove photo works again', async () => {
  const transport = api()
  const changed = []
  accountWithPicture(transport, changed, { avatarSource: 'sso', avatarSsoLabel: 'Authentik' })
  await settle()
  await choosePhotoRow('Upload photo')
  choose(photo())
  await settle()
  await loadCropImage(300, 200)
  button('Save picture', dialog()).click()
  await settle()
  assert.deepEqual(changed, ['/api/avatars/u1/abcdef0123456789'])
  await leave()
  assert.doesNotMatch(document.querySelector('.ik-settings-row').textContent, /synced/i)
  assert.equal(photoButton().getAttribute('aria-describedby'), null)
  await openPhotoMenu()
  assert.equal(menuRow('Remove photo').disabled, false)
})

test('Settings → Account: after an upload or a removal, what the application says next about the picture counts again', async () => {
  const transport = api()
  const state = reactive({ url: '/api/avatars/u1/abcdef0123456789', source: 'sso' })
  withImages(createAuthedImages(transport), () => h(SettingsAccountPage, {
    user: { name: 'misaka', email: 'misaka@example.test' },
    avatar: useAvatarUpload({ api: transport }),
    avatarUrl: state.url,
    avatarSource: state.source,
    avatarSsoLabel: 'Authentik',
  }))
  await settle()
  const marked = () => /Photo synced from Authentik/.test(document.querySelector('.ik-settings-row__description').textContent)
  async function removeOff() {
    await openPhotoMenu()
    const off = menuRow('Remove photo').disabled
    keyEscape()
    await settle()
    return off
  }
  // Removed here: the picture is gone and the page says nothing of single sign-on.
  const confirm = answerConfirm(true)
  try {
    state.source = 'upload'
    await settle()
    await choosePhotoRow('Remove photo')
  } finally {
    confirm.restore()
  }
  state.url = null
  await settle()
  assert.equal(marked(), false)
  // The next /auth/me: the provider's picture is back.
  state.url = '/api/avatars/u1/0123456789abcdef'
  state.source = 'sso'
  await settle()
  assert.equal(marked(), true, 'the marker is back')
  assert.ok(photoButton().getAttribute('aria-describedby'), 'and describes the button')
  assert.equal(await removeOff(), true, 'Remove photo is off again')
})

test('Settings → Account without `avatar` offers no upload, as before', async () => {
  withImages(null, () => h(SettingsAccountPage, { user: { name: 'misaka' }, avatarUrl: '/api/avatars/u1/abcdef0123456789', avatarSource: 'sso', avatarSsoLabel: 'Authentik' }))
  await settle()
  assert.equal(photoButton(), null)
  assert.equal(button('Upload picture'), undefined)
  assert.match(document.querySelector('.ik-settings-row__description').textContent, /Photo synced from Authentik/)
})

test('Settings → Account without a picture shows the initials', async () => {
  withImages(null, () => h(SettingsAccountPage, { user: { name: 'misaka' } }))
  await settle()
  assert.equal(document.querySelector('.ik-avatar__initials').textContent, 'MI')
})

const MEMBERS = [
  { id: 'u1', username: 'misaka', role: 'owner', joined: null, last_seen: null, you: true, avatar: '/api/avatars/u1/abcdef0123456789' },
  { id: 'u2', username: 'kuroko', role: 'editor', joined: null, last_seen: null, avatar: null },
]

test('Members: with `avatars` each name has its picture or its initials; without, none', async () => {
  const transport = api()
  const routes = { members: async () => MEMBERS, setRole: async m => m, remove: async () => {} }
  withImages(createAuthedImages(transport), () => h(SettingsMembersPage, { routes, workspaceName: 'Home', avatars: true }))
  await settle()
  const rows = [...document.querySelectorAll('.ik-settings-people-table__name')]
  const byName = Object.fromEntries(rows.map(row => [row.querySelector('.ik-account-identity__name').textContent, row]))
  assert.equal(byName.misaka.querySelector('.ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true)
  assert.equal(byName.kuroko.querySelector('.ik-avatar__initials').textContent, 'KU')
  mounted.unmount()
  withImages(null, () => h(SettingsMembersPage, { routes, workspaceName: 'Home' }))
  await settle()
  assert.equal(document.querySelector('.ik-settings-people-table__name .ik-avatar'), null)
})

// Users: each account as an AccountIdentity — its picture where the server
// sends one, else the initials; a disabled one keeps its avatar with a
// Disabled chip beside the name, and "you" beside the signed-in admin's.
test('Users: every account has its avatar; a disabled one says Disabled beside its name', async () => {
  const transport = api()
  const routes = {
    users: async () => [
      { id: 'u1', username: 'misaka', created: null, last_seen: null, is_admin: true, disabled: false, avatar: '/api/avatars/u1/abcdef0123456789' },
      { id: 'u2', username: 'kuroko', created: null, last_seen: null, is_admin: false, disabled: true },
    ],
    setAdmin: async u => u, disable: async u => u, enable: async u => u, passwordReset: async () => ({ code: 'c', expires: '' }), remove: async () => {},
  }
  withImages(createAuthedImages(transport), () => h(SettingsUsersPage, { routes, currentUserId: 'u1' }))
  await settle()
  await settle()
  const segment = [...document.querySelectorAll('.ik-segments__option')].find(option => option.textContent.trim().startsWith('All'))
  segment.click()
  await settle()
  const rows = [...document.querySelectorAll('.ik-settings-people-table__name')]
  const byName = Object.fromEntries(rows.map(row => [row.querySelector('.ik-account-identity__name').textContent, row]))
  assert.deepEqual(Object.keys(byName).sort(), ['kuroko', 'misaka'])
  assert.equal(byName.misaka.querySelector('.ik-avatar img')?.getAttribute('src')?.startsWith('blob:'), true)
  assert.match(byName.misaka.textContent, /misaka\s*you/)
  assert.equal(byName.kuroko.querySelector('.ik-avatar__initials').textContent, 'KU')
  assert.deepEqual([...byName.kuroko.querySelectorAll('.ik-chip')].map(chip => chip.textContent.trim()), ['Disabled'])
  assert.deepEqual([...byName.misaka.querySelectorAll('.ik-chip')].map(chip => chip.textContent.trim()), [])
})

test("until the account's picture has loaded the shell shows its own brand initial, not two letters", async () => {
  const never = { request: () => new Promise(() => {}) }
  withImages(createAuthedImages(never), () => h(AppAccount, { account: { name: 'misaka', avatar: '/api/avatars/u1/abcdef0123456789' } }), provideForSource)
  await settle()
  const initials = [...document.querySelectorAll('.ik-app-account__avatar .ik-avatar__initials')].map(one => one.textContent)
  assert.ok(initials.length >= 1)
  assert.ok(initials.every(text => text === 'M'), initials.join(','))
})

test("the account menu shows the user's picture instead of the initial", async () => {
  const transport = api()
  withImages(createAuthedImages(transport), () => h(AppAccount, { account: { name: 'misaka', avatar: '/api/avatars/u1/abcdef0123456789' } }), provideForSource)
  await settle()
  const pictures = [...document.querySelectorAll('.ik-app-account__avatar .ik-avatar img')]
  assert.ok(pictures.length >= 1, 'in the block (no workspace) and the menu header')
  assert.ok(pictures.every(img => img.getAttribute('src').startsWith('blob:')))
  mounted.unmount()
  withImages(null, () => h(AppAccount, { account: { name: 'misaka' } }), provideForSource)
  await settle()
  assert.equal(document.querySelector('.ik-app-account__avatar .ik-avatar'), null)
  assert.equal(document.querySelector('.ik-app-account__avatar').textContent.trim(), 'M')
})
