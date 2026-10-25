// A sign-in page (AuthPageTemplate) for auth-backdrop-browser.test.mjs.
// `window.show({ variant, art, appArt, animated })` renders it: `appArt`
// draws an application's own art (a row of rings) in AuthBackdrop's default
// slot through the page's #background slot, `variant` takes the deprecated
// kit art, and both off leaves the page without a backdrop. `--color-brand`
// is set on the document element, as AppScaffold does from the theme.
import { createApp, h, nextTick, reactive } from 'vue'
import { AuthBackdrop, AuthPageTemplate } from '../../dist/index.js'

// VersionFooter asks the server for the version; there is no server here.
globalThis.fetch = async () => ({ ok: false })
document.documentElement.style.setProperty('--color-brand', '#c9a227')

const state = reactive({ variant: undefined, art: undefined, appArt: false, animated: false })

const style = document.createElement('style')
style.textContent = `
  .app-art { display: grid; grid-template-columns: repeat(6, 1fr); place-items: center; }
  .app-art i { width: 60px; aspect-ratio: 1; border: 4px solid currentColor; border-radius: 50%; }
  .app-art--animated i { animation: app-art-spin 2s linear infinite; }
  @keyframes app-art-spin { to { transform: rotate(1turn); } }
`
document.head.append(style)

const appArt = () => h(
  'div',
  { class: ['app-art', state.animated && 'app-art--animated'], 'data-app-art': '' },
  Array.from({ length: 30 }, (_, index) => h('i', { key: index })),
)

createApp({
  render: () => h(AuthPageTemplate, { logoName: 'Family', mode: 'login', tagline: 'Your family is waiting.', backdrop: state.variant }, {
    ...(state.appArt ? { background: () => h(AuthBackdrop, { art: state.art }, { default: appArt }) } : {}),
    default: () => h('p', { id: 'form', style: 'margin:0;height:120px' }, 'form'),
  }),
}).mount('#app')

window.show = async (next) => {
  Object.assign(state, { variant: undefined, art: undefined, appArt: false, animated: false }, next)
  await nextTick()
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
