// The root's InatorLogo and the v2 one at each size, for
// v2-inator-logo-browser.test.mjs: `#v1-<size>` and
// `#v2-<size>` hold one wordmark each, and the 22px logo of the v2 sign-in
// page is `.ik-auth__logo`.
import { createApp, h } from 'vue'
import { InatorLogo as RootLogo } from '../../dist/index.js'
import { AuthPageTemplate, InatorLogo } from '../../dist/v2.js'

// VersionFooter asks the server for the version; there is no server here.
globalThis.fetch = async () => ({ ok: false })

const sizes = [12, 14, 16, 18, 20, 22, 24, 28, 30, 32]

const app = document.createElement('div')
document.body.append(app)
createApp({
  render: () => [
    ...sizes.flatMap(size => [
      h('div', { id: `v1-${size}`, style: 'padding:8px' }, h(RootLogo, { name: 'Thing', size })),
      h('div', { id: `v2-${size}`, style: 'padding:8px' }, h(InatorLogo, { name: 'Thing', size })),
    ]),
    h(AuthPageTemplate, { logoName: 'Thing', mode: 'login' }, () => h('p', 'form')),
  ],
}).mount(app)
