// The v2 AppScaffold with a page that holds what a user typed: a field on the
// page and an open dialog (the kit's Modal) with a field in it, for
// v2-app-scaffold-resize-browser.test.mjs. `window.show(props)` mounts it
// afresh with those props (`focusMode`, `contentMode`, `authenticated`;
// `dialog: false` leaves the dialog closed); `state.pullToRefresh`, set
// after, turns the scaffold's pull to refresh on or off on the page as it is;
// `window.state.mounts` counts how many times the page was set up;
// `window.blockingTouchListeners()` is how many `touchmove` listeners on the
// document are not passive (each makes a touch scroll wait on the page).

import { createApp, h, reactive, ref } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, menuItem, Modal, navIcons } from '../../dist/v2.js'

const state = reactive({ mounts: 0, dialog: true, pullToRefresh: undefined })
window.state = state

const blocking = new Set()
const add = document.addEventListener.bind(document)
const remove = document.removeEventListener.bind(document)
document.addEventListener = (type, listener, options) => {
  if (type === 'touchmove' && !(typeof options === 'object' && options.passive)) blocking.add(listener)
  return add(type, listener, options)
}
document.removeEventListener = (type, listener, options) => {
  if (type === 'touchmove') blocking.delete(listener)
  return remove(type, listener, options)
}
window.blockingTouchListeners = () => blocking.size

const Page = {
  setup() {
    state.mounts += 1
    const open = ref(state.dialog)
    return () => h('div', { id: 'page' }, [
      h('input', { id: 'page-field', 'aria-label': 'Page field' }),
      h('div', { style: 'height: 1600px' }),
      h(Modal, { show: open.value, 'onUpdate:show': (value) => { open.value = value }, title: 'Edit thing' }, {
        default: () => h('div', [
          h('input', { id: 'dialog-field', 'aria-label': 'Dialog field' }),
          h('div', { style: 'height: 1200px' }),
          h('textarea', { id: 'dialog-notes', 'aria-label': 'Notes' }),
        ]),
      }),
    ])
  },
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/', component: { render: () => null } }, { path: '/things', component: { render: () => null } }],
})

const nav = [menuItem('Things', '/things', navIcons.box)]

let app
window.show = async (props = {}) => {
  app?.unmount()
  state.mounts = 0
  state.pullToRefresh = undefined
  const { dialog = true, ...rest } = props
  state.dialog = dialog
  app = createApp({
    render: () => h(AppScaffold, {
      authenticated: true,
      brandName: 'Testinator',
      nav,
      persistSidebar: false,
      ...rest,
      ...(state.pullToRefresh === undefined ? {} : { pullToRefresh: state.pullToRefresh }),
    }, { default: () => h(Page), public: () => h(Page) }),
  })
  app.use(router)
  app.mount('#app')
  await router.isReady()
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
}
window.ready = window.show()
