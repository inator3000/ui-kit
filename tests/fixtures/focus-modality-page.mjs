// The v2 AppScaffold with a page of the controls a click focuses (a Button,
// a Toggle, a Checkbox), a text field, and an application's own input ringed
// with an outline on itself, for focus-modality-browser.test.mjs and the
// release screenshots. Nothing here installs the modality tracker: the
// scaffold does.
import { createApp, h, ref } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { AppScaffold, Button, Checkbox, Field, TextInput, Toggle, menuItem, navIcons } from '../../dist/v2.js'

// An application's input whose ring is an outline on the input itself (as
// the measurement explorer's date pickers): the outline the shared rule
// turns off everywhere else.
const style = document.createElement('style')
style.textContent = '.app-input:focus-visible { outline: 2px solid #ff7a1a; outline-offset: 2px }'
document.head.append(style)

const Page = {
  setup() {
    const name = ref('')
    const on = ref(false)
    const checked = ref(false)
    return () => h('div', { id: 'page', style: 'display: grid; gap: 16px; justify-items: start; padding: 16px' }, [
      h(Button, { id: 'save' }, () => 'Save'),
      h(Button, { id: 'cancel' }, () => 'Cancel'),
      h(Field, { label: 'Name' }, () => h(TextInput, { id: 'name', modelValue: name.value, 'onUpdate:modelValue': (value) => { name.value = value } })),
      h('input', { id: 'note', class: 'app-input', 'aria-label': 'Note' }),
      h(Toggle, { id: 'notify', 'aria-label': 'Notify', modelValue: on.value, 'onUpdate:modelValue': (value) => { on.value = value } }),
      h(Checkbox, { id: 'agree', modelValue: checked.value, 'onUpdate:modelValue': (value) => { checked.value = value } }, () => 'Agree'),
    ])
  },
}
const router = createRouter({
  history: createWebHashHistory(),
  routes: [{ path: '/:rest(.*)*', component: Page }],
})

const nav = [
  menuItem('Dashboard', '/', navIcons.dashboard),
  menuItem('Things', '/things', navIcons.inventory),
  menuItem('Places', '/places', navIcons.places),
]

createApp({
  render: () => h(AppScaffold, {
    authenticated: true,
    brandName: 'Testinator',
    nav,
    bottomNav: [menuItem('Settings', '/settings', navIcons.settings)],
    persistSidebar: false,
    brandColors: { primary: '#ff7a1a' },
  }, { default: () => h(Page) }),
}).use(router).mount('#app')
window.ready = router.isReady().then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
