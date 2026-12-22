// The browser's Back with a dialog open, for dialog-back-browser.test.mjs:
// an application under a web history (/list, /items/:id) with the kit's
// scaffold, whose item page opens a Modal in several ways.
// `window.state.route` is the page on screen, `window.log` what the pages
// did, `window.state.dirty` whether the form is changed.
import { createApp, computed, defineComponent, h, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { createRouter, createWebHistory, RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { installInatorRouterLifecycle } from '../../dist/runtime.js'
import { ActionMenu, AppScaffold, ConfirmDialog, menuItem, Modal, useDiscardGuard } from '../../dist/v2.js'

const state = reactive({ route: '', guardPage: false, busy: false, locked: false })
window.state = state
window.log = []

const List = defineComponent({
  setup: () => () => h('div', [
    h('h1', { id: 'list' }, 'List'),
    h(RouterLink, { id: 'to-item', to: '/items/1' }, () => 'Item 1'),
  ]),
})

const Item = defineComponent({
  setup() {
    const router = useRouter()
    const route = useRoute()
    onMounted(() => window.log.push('item in'))
    onUnmounted(() => window.log.push('item out'))
    const form = ref(false)
    const text = ref('')
    const inner = ref(false)
    const innerText = ref('')
    const asked = ref(false)
    watch(form, (open) => { if (open) text.value = '' })
    if (state.guardPage) useDiscardGuard({ dirty: true, route: true })
    // A dialog that is in the address: ?edit=1.
    const edit = computed(() => route.query.edit === '1')
    const editText = ref('')
    watch(edit, (open) => { if (open) editText.value = '' })
    window.router = router
    return () => h('div', [
      h('h1', { id: 'item' }, 'Item'),
      h('button', { id: 'open', onClick: () => { form.value = true } }, 'Edit'),
      h('button', { id: 'open-query', onClick: () => { void router.push({ query: { ...route.query, edit: '1' } }) } }, 'Edit at an address'),
      // The dialog first, its address once it has loaded: one press.
      h('button', { id: 'open-then-query', onClick: () => { form.value = true; setTimeout(() => { void router.push({ query: { two: '1' } }) }, 300) } }, 'Edit, then its address'),
      h('button', { id: 'tab', onClick: () => { void router.push({ query: { tab: 'files' } }) } }, 'Files'),
      h('button', { id: 'delete', onClick: () => { asked.value = true } }, 'Delete'),
      h(ActionMenu, { id: 'menu', 'aria-label': 'Actions', options: [{ key: 'a', label: 'Copy' }] }),
      h(Modal, {
        show: form.value, title: 'Edit item', dirty: text.value !== '', busy: state.busy,
        closable: !state.locked, closeOnEsc: !state.locked, class: 'form',
        'onUpdate:show': (value) => { form.value = value },
      }, () => [
        h('input', { id: 'text', value: text.value, onInput: (event) => { text.value = event.target.value } }),
        h('button', { id: 'open-inner', onClick: () => { innerText.value = ''; inner.value = true } }, 'Pick'),
        h('button', { id: 'step', onClick: () => { void router.push({ query: { step: '2' } }) } }, 'Next step'),
        h('button', { id: 'replace', onClick: () => { void router.replace({ query: { draft: '1' } }) } }, 'Keep a draft'),
        h('button', { id: 'save-back', onClick: () => { router.back() } }, 'Save and go back'),
        h(Modal, {
          show: inner.value, title: 'Pick one', dirty: innerText.value !== '', class: 'inner',
          'onUpdate:show': (value) => { inner.value = value },
        }, () => h('input', { id: 'inner-text', value: innerText.value, onInput: (event) => { innerText.value = event.target.value } })),
      ]),
      h(Modal, {
        show: edit.value, title: 'Edit at an address', dirty: editText.value !== '', class: 'by-query',
        // As the applications close such a dialog: its address without the query.
        'onUpdate:show': () => { void router.replace({ query: {} }) },
      }, () => h('input', { id: 'edit-text', value: editText.value, onInput: (event) => { editText.value = event.target.value } })),
      h(ConfirmDialog, {
        show: asked.value, title: 'Delete it?', confirmLabel: 'Delete',
        'onUpdate:show': (value) => { asked.value = value }, onCancel: () => window.log.push('kept'),
      }),
    ])
  },
})

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/list' },
    { path: '/list', component: List, meta: { title: 'List' } },
    { path: '/items/:id', component: Item, meta: { title: 'Item' } },
  ],
})
window.router = router
router.afterEach((to, _from, failure) => { if (!failure) state.route = to.fullPath })
installInatorRouterLifecycle({ router, bootstrap: () => {}, isAuthenticated: () => true, appTitle: 'Testinator' })

createApp({
  render: () => h(AppScaffold, {
    authenticated: true, brandName: 'Testinator', nav: [menuItem('List', '/list')], persistSidebar: false,
  }, { default: () => h(RouterView) }),
}).use(router).mount('#app')
