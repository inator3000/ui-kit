// Settings → Account with a picture single sign-on brought, for
// v2-account-avatar-menu-browser.test.mjs: the avatar is the photo menu's
// button. The transport answers nothing real; the picture falls back to
// the initials, which is all the layout needs.
import { createApp, defineComponent, h } from 'vue'
import { SettingsAccountPage, createAuthedImages, provideAccountAvatars, useAvatarUpload } from '../../dist/v2.js'

const api = {
  request: (_path, options = {}) => Promise.resolve(options.responseType === 'blob' ? new Blob(['x']) : undefined),
}

const Root = defineComponent({
  setup() {
    provideAccountAvatars(createAuthedImages(api))
    const avatar = useAvatarUpload({ api })
    return () => h('div', { style: 'padding:16px;max-width:720px;background:var(--color-bg,#111);color:var(--color-text,#eee);font:14px/20px system-ui' },
      h(SettingsAccountPage, {
        user: { name: 'misaka', email: 'misaka.mikoto@tokiwadai.example.test' },
        avatar,
        avatarUrl: '/api/avatars/u1/abcdef0123456789',
        avatarSource: 'sso',
        avatarSsoLabel: 'Authentik',
        preferences: false,
      }))
  },
})

createApp(Root).mount('#app')
