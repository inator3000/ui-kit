// The two one-time reveals for v2-credential-reveal-layout.test.mjs, with
// the lengths real secrets have: a token of an application's prefix and 32
// characters (`cook_` + 32, as cookinator's), an invite code of 22
// (backend-kit's `token_urlsafe(16)`) and its share link. `fixture.shown`
// is 'token', 'invite', 'invite-once' (`shownOnce`, a server that keeps
// only the code's hash) or null.
import { createApp, h, reactive } from 'vue'
import { createInatorTheme, inatorBrandCssVars } from '../../dist/index.js'
import { InviteRevealModal, TokenRevealModal } from '../../dist/v2.js'

const theme = createInatorTheme({ primary: '#ff7a1a', primaryHover: '#ff9a4d', primaryPressed: '#e85d04' })

const fixture = reactive({
  shown: null,
  token: 'cook_Zq81mXv0Ts4KpLw9Rb2NcY7dHe5FjU3a',
  code: 'Xk3vR9_qLm2TzW8pNa4bYc',
})
window.fixture = fixture

createApp({
  render: () => h('div', { style: { ...inatorBrandCssVars(theme), minHeight: '100vh', background: 'var(--color-surface-0)' } }, [
    fixture.shown === 'token'
      ? h(TokenRevealModal, { token: fixture.token, meta: { name: 'cli', expires: '2027-11-10' }, baseUrl: 'https://cookinator.misaka.ai', onClose: () => { fixture.shown = null } })
      : null,
    fixture.shown === 'invite' || fixture.shown === 'invite-once'
      ? h(InviteRevealModal, { code: fixture.code, meta: { note: 'rei', expiresIn: '7d' }, baseUrl: 'https://cookinator.misaka.ai', shownOnce: fixture.shown === 'invite-once', onClose: () => { fixture.shown = null } })
      : null,
  ]),
}).mount('#app')

window.settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 300))))
